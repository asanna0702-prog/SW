document.addEventListener('DOMContentLoaded', () => {
  // Mode Switcher
  const btnDebateMode = document.getElementById('btn-debate-mode');
  const btnPresentationMode = document.getElementById('btn-presentation-mode');
  const sectionDebate = document.getElementById('debate-section');
  const sectionPresentation = document.getElementById('presentation-section');
  
  // Results Area
  const resultsSection = document.getElementById('results-section');
  const aiResponseContainer = document.getElementById('ai-response-container');
  const btnReset = document.getElementById('btn-reset');
  
  // Feedback Area
  const feedbackArea = document.getElementById('feedback-area');
  const feedbackLabel = document.getElementById('feedback-label');
  const userRebuttalInput = document.getElementById('user-rebuttal');
  const btnSubmitRebuttal = document.getElementById('btn-submit-rebuttal');

  // API Key Logic
  const apiKeyInput = document.getElementById('api-key-input');
  const btnSaveKey = document.getElementById('btn-save-key');
  
  apiKeyInput.value = localStorage.getItem('gemini_api_key') || '';
  
  btnSaveKey.addEventListener('click', () => {
    localStorage.setItem('gemini_api_key', apiKeyInput.value.trim());
    alert('API 키가 저장되었습니다.');
  });

  let currentMode = 'debate'; // 'debate' | 'presentation'
  let currentActiveCardId = null;

  // --- Mode Switching ---
  btnDebateMode.addEventListener('click', () => {
    currentMode = 'debate';
    btnDebateMode.classList.add('active');
    btnPresentationMode.classList.remove('active');
    sectionDebate.classList.add('active-section');
    sectionPresentation.classList.remove('active-section');
    hideResults();
  });

  btnPresentationMode.addEventListener('click', () => {
    currentMode = 'presentation';
    btnPresentationMode.classList.add('active');
    btnDebateMode.classList.remove('active');
    sectionPresentation.classList.add('active-section');
    sectionDebate.classList.remove('active-section');
    hideResults();
  });

  // --- Debate Evidence Logic ---
  const evidenceContainer = document.getElementById('evidence-container');
  const btnAddEvidence = document.getElementById('btn-add-evidence');

  btnAddEvidence.addEventListener('click', () => {
    const currentCount = evidenceContainer.querySelectorAll('.evidence-item').length;
    const newItem = document.createElement('div');
    newItem.className = 'evidence-item';
    newItem.innerHTML = `
      <span class="evidence-number">${currentCount + 1}.</span>
      <input type="text" class="evidence-input" placeholder="새로운 근거를 입력하세요">
    `;
    evidenceContainer.appendChild(newItem);
  });

  // --- Submit Handlers ---
  const btnSubmitDebate = document.getElementById('btn-submit-debate');
  const btnSubmitPresentation = document.getElementById('btn-submit-presentation');

  btnSubmitDebate.addEventListener('click', async () => {
    const topic = document.getElementById('debate-topic').value;
    const stance = document.querySelector('input[name="stance"]:checked').value;
    const argument = document.getElementById('debate-argument').value;
    const evidenceInputs = document.querySelectorAll('.evidence-input');
    const evidence = Array.from(evidenceInputs).map(i => i.value).filter(v => v.trim() !== '');

    if(!topic || !argument) {
      alert("주제와 핵심 주장을 모두 입력해주세요.");
      return;
    }

    setLoading(btnSubmitDebate);
    try {
      const results = await window.AIService.analyzeDebate(topic, stance, argument, evidence);
      renderResults(results);
    } catch (error) {
      alert(error.message);
    }
    resetLoading(btnSubmitDebate, 'AI 분석 요청하기');
  });

  btnSubmitPresentation.addEventListener('click', async () => {
    const title = document.getElementById('presentation-title').value;
    const script = document.getElementById('presentation-script').value;

    if(!title || !script) {
      alert("발표 제목과 대본을 모두 입력해주세요.");
      return;
    }

    setLoading(btnSubmitPresentation);
    try {
      const results = await window.AIService.analyzePresentation(title, script);
      renderResults(results);
    } catch (error) {
      alert(error.message);
    }
    resetLoading(btnSubmitPresentation, 'AI 분석 요청하기');
  });

  btnReset.addEventListener('click', () => {
    hideResults();
  });

  // --- UI Helpers ---
  function setLoading(button) {
    button.disabled = true;
    button.innerText = '분석 중...';
  }

  function resetLoading(button, text) {
    button.disabled = false;
    button.innerText = text;
  }

  function hideResults() {
    resultsSection.classList.add('hidden');
    aiResponseContainer.innerHTML = '';
    feedbackArea.classList.add('hidden');
    // Also scroll up
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function renderResults(results) {
    // Hide forms, show results
    sectionDebate.classList.remove('active-section');
    sectionPresentation.classList.remove('active-section');
    resultsSection.classList.remove('hidden');
    aiResponseContainer.innerHTML = '';
    feedbackArea.classList.add('hidden');

    results.forEach(item => {
      const card = document.createElement('div');
      card.className = 'ai-card';
      card.id = item.id;
      
      card.innerHTML = `
        <h3>${item.title}</h3>
        <p>${item.content}</p>
        <div class="action-tabs">
          <button class="action-tab-btn" data-action="rebuttal" data-id="${item.id}">
            ${currentMode === 'debate' ? '재반박하기 ✍️' : '답변 구상하기 ✍️'}
          </button>
          <button class="action-tab-btn" data-action="edit" data-id="${item.id}">
            수정 가이드 받기 🛠️
          </button>
        </div>
      `;
      aiResponseContainer.appendChild(card);
    });

    // Attach event listeners to new buttons
    const actionBtns = aiResponseContainer.querySelectorAll('.action-tab-btn');
    actionBtns.forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = e.target.getAttribute('data-id');
        const action = e.target.getAttribute('data-action');
        openFeedbackArea(id, action);
      });
    });
  }

  function openFeedbackArea(id, action) {
    currentActiveCardId = id;
    feedbackArea.classList.remove('hidden');
    
    if (action === 'rebuttal') {
      feedbackLabel.innerText = currentMode === 'debate' 
        ? 'AI의 지적에 대한 당신의 재반박을 입력하세요:' 
        : '이 예상 질문에 대한 당신의 답변을 입력하세요:';
    } else {
      feedbackLabel.innerText = '어떻게 수정하면 좋을지 구체적인 방향을 AI에게 물어보세요:';
    }
    
    userRebuttalInput.value = '';
    userRebuttalInput.focus();
    
    // Scroll to feedback area
    feedbackArea.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  // --- Handle Feedback Submission ---
  btnSubmitRebuttal.addEventListener('click', async () => {
    const text = userRebuttalInput.value.trim();
    if (!text) return;

    setLoading(btnSubmitRebuttal);
    
    try {
      const reply = await window.AIService.handleFeedback(text, currentMode);
      appendFeedbackInteraction(text, reply);
      userRebuttalInput.value = '';
    } catch (error) {
      alert(error.message);
    }
    
    resetLoading(btnSubmitRebuttal, '전송');
  });

  function appendFeedbackInteraction(userText, aiReply) {
    // We insert this directly above the feedback area to form a chat-like history
    const historyContainer = document.createElement('div');
    
    const userMsg = document.createElement('div');
    userMsg.className = 'user-card';
    userMsg.innerHTML = `<p>${userText}</p>`;
    
    const aiMsg = document.createElement('div');
    aiMsg.className = 'ai-card';
    aiMsg.style.marginTop = '1rem';
    aiMsg.style.borderLeftColor = 'var(--success-color)';
    aiMsg.innerHTML = `
      <h3 style="color: var(--success-color)">💡 AI 피드백</h3>
      <p>${aiReply}</p>
    `;

    historyContainer.appendChild(userMsg);
    historyContainer.appendChild(aiMsg);

    // Insert before the feedback form
    resultsSection.insertBefore(historyContainer, feedbackArea);
    
    aiMsg.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

});
