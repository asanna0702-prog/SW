class AIService {
  static getApiKey() {
    return localStorage.getItem('gemini_api_key') || '';
  }

  // Simulated delay for realism
  static async simulateDelay(ms = 1500) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  static async getAvailableModel(apiKey) {
    const listUrl = `https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`;
    const response = await fetch(listUrl);
    
    if (!response.ok) {
      throw new Error(`API 키 오류 (${response.status})`);
    }
    
    const data = await response.json();
    const models = data.models || [];
    
    const validModels = models.filter(m => 
      m.supportedGenerationMethods?.includes('generateContent') && 
      m.name.includes('gemini')
    );
    
    if (validModels.length === 0) {
      throw new Error("사용 가능한 모델이 없습니다.");
    }
    
    // 무료 할당량이 가장 넉넉한 순서대로 찾습니다.
    // 1. 가장 가벼운 flash 모델 (3.1 등 무거운 모델 배제)
    const flashModel = validModels.find(m => m.name.includes('flash'));
    if (flashModel) return flashModel.name;
    
    // 2. 구형 1.0 pro 모델
    const oldPro = validModels.find(m => m.name.includes('1.0-pro'));
    if (oldPro) return oldPro.name;
    
    // 3. 무거운 최신 모델(3.1)을 제외한 나머지
    const safeModel = validModels.find(m => !m.name.includes('3.1'));
    if (safeModel) return safeModel.name;
    
    // 4. 어쩔 수 없을 경우 리스트의 맨 마지막(보통 구형 모델)을 반환
    return validModels[validModels.length - 1].name;
  }

  static async callGeminiAPI(promptText) {
    const apiKey = this.getApiKey();
    if (!apiKey) throw new Error("NO_KEY");

    const modelName = await this.getAvailableModel(apiKey);
    const url = `https://generativelanguage.googleapis.com/v1beta/${modelName}:generateContent?key=${apiKey}`;
    
    const payload = {
      contents: [{ parts: [{ text: promptText }] }],
      generationConfig: { responseMimeType: "application/json" }
    };

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(errorText); // Throw raw error to be caught by fallback
    }

    const data = await response.json();
    return JSON.parse(data.candidates[0].content.parts[0].text);
  }

  static async callGeminiText(promptText) {
    const apiKey = this.getApiKey();
    if (!apiKey) throw new Error("NO_KEY");

    const modelName = await this.getAvailableModel(apiKey);
    const url = `https://generativelanguage.googleapis.com/v1beta/${modelName}:generateContent?key=${apiKey}`;
    
    const payload = {
      contents: [{ parts: [{ text: promptText }] }]
    };

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(errorText);
    }

    const data = await response.json();
    return data.candidates[0].content.parts[0].text;
  }

  // --- MOCK FALLBACK DATA ---
  static getMockDebate(topic, stance, argument, evidence) {
    const firstEv = evidence[0] || '제시하신 근거';
    return [
      {
        id: 'arg-1',
        title: '⚠️ 논리적 비약 (Logical Leap) [MOCK]',
        content: `"${argument}" 주장을 뒷받침하기 위해 "${firstEv}"을(를) 근거로 드셨습니다. 하지만 상대측에서는 '해당 근거는 일부 한정된 상황에만 적용되는 특수한 사례'라고 공격할 수 있습니다.`,
        type: 'logic_error'
      },
      {
        id: 'arg-2',
        title: '🎯 예상되는 반론 (Expected Counterargument) [MOCK]',
        content: `상대 토론자는 [${topic}] 정책 도입 시 발생할 '풍선 효과'를 지적할 것입니다. 특정 분야에서의 이점이 다른 분야의 손실로 이어질 수 있다는 점에 대비하세요.`,
        type: 'counter'
      }
    ];
  }

  static getMockPresentation(title) {
    return [
      {
        id: 'qna-1',
        title: '🤔 예상 질문 (Q&A) [MOCK]',
        content: `발표하신 [${title}] 내용 중 통계 자료의 최신성과 출처에 대해 청중이 질문할 가능성이 높습니다.`,
        type: 'qna'
      },
      {
        id: 'qna-2',
        title: '⚠️ 흐름 단절 [MOCK]',
        content: `결론부로 넘어가는 브릿지가 약합니다. 해결 방안을 제시하기 전에 문제의 심각성을 한 번 더 요약해주세요.`,
        type: 'logic_error'
      }
    ];
  }

  static getMockFeedback(userText) {
    return `훌륭한 답변입니다! "${userText}"라는 논리는 훌륭하지만, 구체적인 사례를 덧붙인다면 완벽할 것입니다. [MOCK]`;
  }
  // -------------------------

  static async analyzeDebate(topic, stance, argument, evidence) {
    try {
      const prompt = `당신은 대학생 토론을 도와주는 상대측 토론자입니다.\n주제: ${topic}\n입장: ${stance}\n주장: ${argument}\n근거: ${evidence.join(', ')}\n논리적 비약 1개와 예상 반론 1개를 아래 JSON 배열로 응답하세요.\n[{"id":"arg-1","title":"⚠️ 논리적 비약","content":"...","type":"logic_error"},{"id":"arg-2","title":"🎯 예상 반론","content":"...","type":"counter"}]`;
      return await this.callGeminiAPI(prompt);
    } catch (e) {
      console.warn("API Error, falling back to mock:", e);
      if(e.message !== "NO_KEY") alert("API 할당량 초과 또는 오류가 발생하여 임시(Mock) 데이터로 결과를 보여드립니다.\n에러: " + e.message.substring(0,100));
      await this.simulateDelay();
      return this.getMockDebate(topic, stance, argument, evidence);
    }
  }

  static async analyzePresentation(title, script) {
    try {
      const prompt = `당신은 비판적인 청중입니다.\n발표 제목: ${title}\n대본: ${script}\n흐름 단절 1개와 예상 질문 1개를 아래 JSON 배열로 응답하세요.\n[{"id":"qna-1","title":"⚠️ 흐름 단절","content":"...","type":"logic_error"},{"id":"qna-2","title":"🤔 예상 질문","content":"...","type":"qna"}]`;
      return await this.callGeminiAPI(prompt);
    } catch (e) {
      console.warn("API Error, falling back to mock:", e);
      if(e.message !== "NO_KEY") alert("API 할당량 초과 또는 오류가 발생하여 임시(Mock) 데이터로 결과를 보여드립니다.");
      await this.simulateDelay();
      return this.getMockPresentation(title);
    }
  }

  static async handleFeedback(userText, contextType) {
    try {
      const prompt = `당신의 지적에 대해 사용자가 다음과 같이 재반박했습니다: "${userText}"\n이에 대한 짧은 조언을 3문장으로 주세요.`;
      return await this.callGeminiText(prompt);
    } catch (e) {
      console.warn("API Error, falling back to mock:", e);
      await this.simulateDelay(800);
      return this.getMockFeedback(userText);
    }
  }
}

window.AIService = AIService;
