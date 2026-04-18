// content.js
let isModalPassed = false;
let currentTargetAction = null; // Store the function to resume original action
let modalOpen = false;

// Function to find "Accept" buttons on the page dynamically
function getAcceptButtons() {
    const buttons = document.querySelectorAll('button, input[type="submit"], input[type="button"], a');
    const acceptKeywords = ['accept', 'i agree', 'agree', 'proceed', 'continue'];
    
    return Array.from(buttons).filter(btn => {
        // Prevent matching internal buttons of the extension
        if (btn.classList.contains('tc-ext-internal')) return false; 
        
        const text = (btn.innerText || btn.value || '').toLowerCase().trim();
        return acceptKeywords.some(keyword => text.includes(keyword) || text === keyword);
    });
}

// Intercept clicks on any of the matched buttons
function attachInterceptors() {
    // Handling multiple accept buttons on the same page
    const buttons = getAcceptButtons();
    buttons.forEach(btn => {
        if (!btn.dataset.tcIntercepted) {
            btn.dataset.tcIntercepted = 'true';
            btn.addEventListener('click', handleIntercept, { capture: true, passive: false });
        }
    });
}

function handleIntercept(e) {
    if (isModalPassed) return; // Allow normal action

    e.preventDefault();
    e.stopPropagation();
    
    // Store original action to resume later
    const originalTarget = e.currentTarget;
    currentTargetAction = () => {
        isModalPassed = true;
        originalTarget.click(); // programmatically click again (now bypasses due to isModalPassed)
    };

    if (!modalOpen) {
        showLoadingModal();
        analyzeTermsAndShowQuestions();
    }
}

// Extract page text. Fallback for dynamic containers (main content area usually has lots of text)
function extractPageText() {
    // Try to find common T&C container classes/ids
    const possibleContainers = document.querySelectorAll('.terms, #terms, .content, article, main');
    let text = "";
    
    if (possibleContainers.length > 0) {
        possibleContainers.forEach(container => text += (container.innerText || "") + " \n ");
    } else {
        text = document.body ? document.body.innerText : (document.documentElement ? document.documentElement.innerText : "");
    }
    
    return (text || "").trim();
}

async function fetchQuestionsFromBackend(textChunk) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000); // 5 sec timeout
    try {
        const response = await fetch('http://localhost:8055/analyze', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text: textChunk }),
            signal: controller.signal
        });
        clearTimeout(timeoutId);
        if (!response.ok) throw new Error("API failed");
        
        const data = await response.json();
        return data.questions;
    } catch (e) {
        clearTimeout(timeoutId);
        console.warn("Backend API failed or not reachable (" + e.message + "). Falling back to default questions.");
        return [
            { id: 'q1', text: "This website reserves the right to share or sell your data to third parties. Do you accept this?", harmful_answer: "yes", alert_message: "WARNING: By selecting Yes, you are allowing this website to sell your personal data!" },
            { id: 'q2', text: "You are agreeing to an auto-renewing subscription that may be difficult to cancel. Do you accept?", harmful_answer: "yes", alert_message: "WARNING: Be prepared for unexpected, recurring billing charges that may be hard to stop." },
            { id: 'q3', text: "This agreement forces you into arbitration and waives your right to a class-action lawsuit. Do you accept?", harmful_answer: "yes", alert_message: "WARNING: By selecting Yes, you give up critical legal rights to sue if the company wrongs you." },
            { id: 'q4', text: "The service provider claims ownership over any user-generated content you upload. Do you accept?", harmful_answer: "yes", alert_message: "WARNING: The company will own your photos or text content permanently if you say Yes." },
            { id: 'q5', text: "The company can change these terms at any time without directly notifying you. Do you accept?", harmful_answer: "yes", alert_message: "WARNING: The company can bind you to new rules in the future without your explicit consent." }
        ];
    }
}

async function analyzeTermsAndShowQuestions() {
    // Extract company name from meta tags or title
    const companyName = document.querySelector('meta[property="og:site_name"]')?.content 
                     || document.title.split('-')[0].split('|')[0].trim() 
                     || window.location.hostname;

    try {
        const text = extractPageText();
        // In a real scenario, we might chunk the text to avoid payload too large errors
        const chunk = text.substring(0, 15000); 
        
        const questions = await fetchQuestionsFromBackend(chunk);
        renderQuestions(questions, companyName);
    } catch (error) {
        console.error("Critical error in analysis:", error);
        // Fallback to render defaults if anything completely crashes
        renderQuestions([
            { id: 'q1', text: "This website reserves the right to share or sell your data to third parties. Do you accept this?", harmful_answer: "yes", alert_message: "WARNING: By selecting Yes, you are allowing this website to sell your personal data!" },
            { id: 'q2', text: "You are agreeing to an auto-renewing subscription that may be difficult to cancel. Do you accept?", harmful_answer: "yes", alert_message: "WARNING: Be prepared for unexpected, recurring billing charges that may be hard to stop." },
            { id: 'q3', text: "This agreement forces you into arbitration and waives your right to a class-action lawsuit. Do you accept?", harmful_answer: "yes", alert_message: "WARNING: By selecting Yes, you give up critical legal rights to sue if the company wrongs you." },
            { id: 'q4', text: "The service provider claims ownership over any user-generated content you upload. Do you accept?", harmful_answer: "yes", alert_message: "WARNING: The company will own your photos or text content permanently if you say Yes." },
            { id: 'q5', text: "The company can change these terms at any time without directly notifying you. Do you accept?", harmful_answer: "yes", alert_message: "WARNING: The company can bind you to new rules in the future without your explicit consent." }
        ], companyName);
    }
}

// Modal UI Functions
function createModalOverlay() {
    let overlay = document.getElementById('tc-ext-overlay');
    if (overlay) return overlay;

    overlay = document.createElement('div');
    overlay.id = 'tc-ext-overlay';
    // Using inline style for positioning over everything
    overlay.style.cssText = `
        position: fixed; top: 0; left: 0; width: 100vw; height: 100vh;
        background: rgba(0, 0, 0, 0.7); z-index: 2147483647;
        display: flex; justify-content: center; align-items: center;
        backdrop-filter: blur(4px); font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
    `;
    
    const modalBox = document.createElement('div');
    modalBox.id = 'tc-ext-modal-box';
    overlay.appendChild(modalBox);
    document.body.appendChild(overlay);
    modalOpen = true;
    return overlay;
}

function showLoadingModal() {
    const overlay = createModalOverlay();
    const modalBox = overlay.querySelector('#tc-ext-modal-box');
    modalBox.innerHTML = `
        <div class="tc-ext-loading-container">
            <h2 class="tc-ext-title">Analyzing Terms & Conditions...</h2>
            <div class="tc-ext-spinner"></div>
            <p class="tc-ext-subtitle">Looking for critical clauses...</p>
        </div>
    `;
}

function renderQuestions(questions, companyName = "the website") {
    const overlay = document.getElementById('tc-ext-overlay');
    if (!overlay) return;
    const modalBox = overlay.querySelector('#tc-ext-modal-box');
    
    let questionsHtml = questions.map((q, index) => `
        <div class="tc-ext-question-block">
            <p class="tc-ext-q-text">${index + 1}. ${q.text}</p>
            <div class="tc-ext-options">
                 <label><input type="radio" class="tc-ext-radio" name="q_${index}" value="yes" 
                     data-harmful="${q.harmful_answer === 'yes' ? 'true' : 'false'}" 
                     data-alert="${q.alert_message || ''}" required> Yes</label>
                 <label><input type="radio" class="tc-ext-radio" name="q_${index}" value="no" 
                     data-harmful="${q.harmful_answer === 'no' ? 'true' : 'false'}" 
                     data-alert="${q.alert_message || ''}" required> No</label>
            </div>
        </div>
    `).join('');

    modalBox.innerHTML = `
        <div class="tc-ext-content-container">
            <h2 class="tc-ext-title">Important: Review These Clauses</h2>
            <p class="tc-ext-warning">By accepting, you might be agreeing to the following terms. Please acknowledge them to proceed.</p>
            <form id="tc-ext-form">
                <div class="tc-ext-brand-header">
                    Accepting Terms for <span class="tc-brand-name">${companyName}</span>
                </div>
                <div class="tc-ext-questions-scroll">
                    ${questionsHtml}
                </div>
                <div class="tc-ext-actions">
                    <button type="button" class="tc-ext-btn tc-ext-btn-cancel tc-ext-internal" id="tc-ext-cancel-btn">Cancel</button>
                    <button type="submit" class="tc-ext-btn tc-ext-btn-proceed tc-ext-internal" id="tc-ext-proceed-btn" disabled>Proceed</button>
                </div>
            </form>
        </div>
    `;

    const form = modalBox.querySelector('#tc-ext-form');
    const proceedBtn = modalBox.querySelector('#tc-ext-proceed-btn');
    const cancelBtn = modalBox.querySelector('#tc-ext-cancel-btn');

    // Validation and Alert triggering
    form.addEventListener('change', (e) => {
        const activeRadio = e.target;
        if (activeRadio && activeRadio.dataset.harmful === 'true') {
            playAlertSound();
            alert(activeRadio.dataset.alert || 'WARNING: You are agreeing to a potentially harmful condition!');
        }

        const radios = form.querySelectorAll('input[type="radio"]:checked');
        if (radios.length === questions.length) {
            proceedBtn.disabled = false;
            proceedBtn.classList.add('active');
        }
    });

    cancelBtn.addEventListener('click', () => {
        closeModal();
    });

    form.addEventListener('submit', (e) => {
        e.preventDefault();
        closeModal();
        if (currentTargetAction) {
            currentTargetAction();
        }
    });
}

function closeModal() {
    const overlay = document.getElementById('tc-ext-overlay');
    if (overlay) {
        overlay.remove();
    }
    modalOpen = false;
    currentTargetAction = null;
}

// Function to play a very common error double-beep "uh-oh" sound
function playAlertSound() {
    try {
        const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        
        function playBeep(freq, startTime, duration) {
            const oscillator = audioCtx.createOscillator();
            const gainNode = audioCtx.createGain();
            oscillator.connect(gainNode);
            gainNode.connect(audioCtx.destination);
            
            oscillator.type = 'square';
            oscillator.frequency.value = freq;
            
            // Start volume and quickly fade out
            gainNode.gain.setValueAtTime(0.05, startTime);
            gainNode.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
            
            oscillator.start(startTime);
            oscillator.stop(startTime + duration);
        }

        const now = audioCtx.currentTime;
        // Classic common alert pattern (high beep then low beep)
        playBeep(440, now, 0.15);        // 440 Hz for 150ms
        playBeep(330, now + 0.15, 0.3);  // 330 Hz for 300ms
        
    } catch (e) {
        console.warn('Audio could not be played:', e);
    }
}

// Reset state when tab changes
function resetState() {
    isModalPassed = false;
    closeModal();
    attachInterceptors(); // Re-attach in case DOM changed completely
}

// Listen for messages from background script
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.action === "ANALYZE_TC_ON_DEMAND") {
        if (!modalOpen) {
            showLoadingModal();
            analyzeTermsAndShowQuestions();
        }
    } else if (message.action === "RESET_STATE") {
        resetState();
    }
});

// Use MutationObserver to handle dynamic buttons (react, nextjs, iframes)
const observer = new MutationObserver((mutations) => {
    attachInterceptors();
});
observer.observe(document.body, { childList: true, subtree: true });

// Initial attachment
attachInterceptors();
