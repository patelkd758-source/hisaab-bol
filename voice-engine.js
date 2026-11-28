// Speech Recognition, NLP Parser & Voice Synthesis Engine for Gujarati, Hindi & Indian English

class VoiceAssistantEngine {
  constructor() {
    this.recognition = null;
    this.synthesis = window.speechSynthesis;
    this.isListening = false;
    this.lang = 'gu-IN';
    this.onStateChange = null;
    this.onTranscript = null;
    this.onParsedCommand = null;
    this.onError = null;
    this.activeVoice = null;

    this.initSpeechRecognition();
    this.loadVoices();
  }

  loadVoices() {
    if (!this.synthesis) return;
    const updateVoices = () => {
      this.voices = this.synthesis.getVoices();
    };
    updateVoices();
    if (this.synthesis.onvoiceschanged !== undefined) {
      this.synthesis.onvoiceschanged = updateVoices;
    }
  }

  initSpeechRecognition() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      this.recognition = new SpeechRecognition();
      this.recognition.continuous = false;
      this.recognition.interimResults = true;
      this.recognition.maxAlternatives = 3;

      this.recognition.onstart = () => {
        this.isListening = true;
        if (this.onStateChange) this.onStateChange(true);
      };

      this.recognition.onresult = (event) => {
        let interimTranscript = '';
        let finalTranscript = '';
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            finalTranscript += event.results[i][0].transcript;
          } else {
            interimTranscript += event.results[i][0].transcript;
          }
        }
        
        const currentText = finalTranscript || interimTranscript;
        if (this.onTranscript) this.onTranscript(currentText, Boolean(finalTranscript));

        if (finalTranscript) {
          this.handleFinalTranscript(finalTranscript);
        }
      };

      this.recognition.onerror = (event) => {
        console.warn('Speech recognition error:', event.error);
        this.isListening = false;
        if (this.onStateChange) this.onStateChange(false);
        if (this.onError) this.onError(event.error);
      };

      this.recognition.onend = () => {
        this.isListening = false;
        if (this.onStateChange) this.onStateChange(false);
      };
    }
  }

  setLanguage(langCode) {
    if (langCode === 'gu') this.lang = 'gu-IN';
    else if (langCode === 'hi') this.lang = 'hi-IN';
    else this.lang = 'en-IN';
    
    if (this.recognition) {
      this.recognition.lang = this.lang;
    }
  }

  startListening() {
    if (!this.recognition) {
      if (this.onError) this.onError('not_supported');
      return false;
    }
    try {
      this.recognition.lang = this.lang;
      this.recognition.start();
      return true;
    } catch (e) {
      console.warn('Recognition start exception:', e);
      try {
        this.recognition.stop();
        setTimeout(() => this.recognition.start(), 200);
      } catch (err) {}
      return false;
    }
  }

  stopListening() {
    if (this.recognition && this.isListening) {
      try {
        this.recognition.stop();
      } catch (e) {}
    }
  }

  speak(text, onComplete) {
    if (!this.synthesis) {
      if (onComplete) onComplete();
      return;
    }

    // Cancel current speech
    this.synthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = this.lang;
    utterance.rate = 0.95; // Friendly, clear shopkeeper pace
    utterance.pitch = 1.0;

    // Pick best native voice if available
    if (this.voices && this.voices.length > 0) {
      const langPrefix = this.lang.split('-')[0];
      const match = this.voices.find(v => v.lang === this.lang || v.lang.startsWith(langPrefix));
      if (match) utterance.voice = match;
    }

    utterance.onend = () => {
      if (onComplete) onComplete();
    };
    utterance.onerror = () => {
      if (onComplete) onComplete();
    };

    this.synthesis.speak(utterance);
  }

  // Gujarati and Hindi numerals converter: ૫૦૦ -> 500, ५०० -> 500
  normalizeNumerals(str) {
    const gujaratiNums = { '૦': '0', '૧': '1', '૨': '2', '૩': '3', '૪': '4', '૫': '5', '૬': '6', '૭': '7', '૮': '8', '૯': '9' };
    const devanagariNums = { '०': '0', '१': '1', '२': '2', '३': '3', '४': '4', '५': '5', '६': '6', '७': '7', '८': '8', '९': '9' };
    
    let res = '';
    for (const ch of str) {
      if (gujaratiNums[ch] !== undefined) res += gujaratiNums[ch];
      else if (devanagariNums[ch] !== undefined) res += devanagariNums[ch];
      else res += ch;
    }
    return res;
  }

  // Smart Parser for Kirana voice intents
  parseCommand(rawText, customerList = []) {
    const text = this.normalizeNumerals(rawText).trim().toLowerCase();
    
    // Check for "Confirmation" response (હા / ના / yes / no / cancel / confirm)
    if (/^(હા|હાજી|બરાબર|સાચવો|હા ઉમેરો|ઓકે|ok|yes|confirm|save|haa|ha)/i.test(text)) {
      return { action: 'CONFIRM' };
    }
    if (/^(ના|નાજી|રદ કરો|કેન્સલ|cancel|no|nah|mat karo)/i.test(text)) {
      return { action: 'CANCEL' };
    }

    // Check for "Daily Accounting Summary" intent ("આજનો હિસાબ", "આજનો હિસાબ સંભળાવ", "आज का हिसाब", "today's hisaab")
    if (text.includes('આજનો હિસાબ') || text.includes('હિસાબ સંભળાવ') || text.includes('આજનો અહેવાલ') || 
        text.includes('आज का हिसाब') || text.includes('हिसाब सुनाओ') || text.includes("today's summary") || 
        text.includes("today's hisaab") || text.includes('daily summary')) {
      return { action: 'DAILY_SUMMARY' };
    }

    // Check for "Customer Balance Enquiry" intent ("રમેશના કેટલા રૂપિયા બાકી છે?", "रमेश के कितने पैसे बाकी हैं?")
    if (text.includes('કેટલા રૂપિયા બાકી') || text.includes('કેટલા બાકી') || text.includes('કેટલું બાકી') || 
        text.includes('कितने बाकी') || text.includes('कितने पैसे बाकी') || text.includes('balance') || text.includes('pending')) {
      // Find which customer
      let matchedCust = null;
      for (const cust of customerList) {
        const cname = cust.name.toLowerCase().replace('ભાઈ', '').replace('શેઠ', '').trim();
        if (text.includes(cname) || (cust.nameEn && text.includes(cust.nameEn.toLowerCase()))) {
          matchedCust = cust;
          break;
        }
      }
      return {
        action: 'BALANCE_ENQUIRY',
        customer: matchedCust,
        rawText
      };
    }

    // Extract Amount (e.g., 500, ૫૦૦, 1200)
    let extractedAmount = null;
    const numMatch = text.match(/\b\d+(\.\d+)?\b/);
    if (numMatch) {
      extractedAmount = parseFloat(numMatch[0]);
    } else {
      // Common verbal amount words in Gujarati/Hindi/English
      const verbalAmounts = {
        'સો': 100, 'એક સો': 100, 'બસો': 200, 'બે સો': 200, 'ત્રણસો': 300, 'ચારસો': 400, 'પાંચસો': 500,
        'છસો': 600, 'સાતસો': 700, 'આઠસો': 800, 'નવસો': 900, 'હજાર': 1000, 'એક હજાર': 1000,
        'દોઢસો': 150, 'અઢીસો': 250, 'પાંચ હજાર': 5000, 'દસ હજાર': 10000,
        'सौ': 100, 'दो सौ': 200, 'तीन सौ': 300, 'चार सौ': 400, 'पांच सौ': 500, 'हजार': 1000,
        'hundred': 100, 'two hundred': 200, 'five hundred': 500, 'thousand': 1000
      };
      for (const [key, val] of Object.entries(verbalAmounts)) {
        if (text.includes(key)) {
          extractedAmount = val;
          break;
        }
      }
    }

    // Determine Transaction Type
    let detectedType = null; // 'credit' (udhar), 'payment' (jama), 'expense' (kharch), 'sale' (vechan)

    if (text.includes('ઉધાર') || text.includes('બાકી') || text.includes('ઉધાર આપ્યા') || 
        text.includes('उधार') || text.includes('उधार दिए') || text.includes('credit')) {
      detectedType = 'credit';
    } else if (text.includes('જમા') || text.includes('આપ્યા જમા') || text.includes('જમા મળ્યા') || text.includes('આવ્યા') || 
               text.includes('જમા કર્યા') || text.includes('जमा') || text.includes('जमा मिला') || text.includes('payment') || text.includes('received')) {
      detectedType = 'payment';
    } else if (text.includes('ખર્ચ') || text.includes('ખર્ચો') || text.includes('ચા') || text.includes('નાસ્તો') || 
               text.includes('લાઈટ બિલ') || text.includes('ભાડું') || text.includes('खर्च') || text.includes('expense')) {
      detectedType = 'expense';
    } else if (text.includes('વેચાણ') || text.includes('રોકડ') || text.includes('બિક્રી') || text.includes('વેચ્યા') || 
               text.includes('बिक्री') || text.includes('sale') || text.includes('sold')) {
      detectedType = 'sale';
    }

    // Match Customer Name from customerList or extract spoken name
    let matchedCustomer = null;
    let customerName = '';

    for (const cust of customerList) {
      const pureName = cust.name.toLowerCase().replace('ભાઈ', '').replace('શેઠ', '').trim();
      if (text.includes(pureName) || (cust.nameEn && text.includes(cust.nameEn.toLowerCase())) || (cust.nameHi && text.includes(cust.nameHi.toLowerCase()))) {
        matchedCustomer = cust;
        customerName = cust.name;
        break;
      }
    }

    // If customer not matched from list, look for names like "રમેશને", "સુરેશને", "મહેશને" or "रमेश को"
    if (!matchedCustomer) {
      const nameMatchGu = text.match(/([a-zA-Z\u0A80-\u0AFF\u0900-\u097F]+)(ને| ને| કો| ko)\b/);
      if (nameMatchGu && nameMatchGu[1]) {
        let extracted = nameMatchGu[1].trim();
        // filter out keywords
        if (!['તે', 'આ', 'કોઈ'].includes(extracted)) {
          customerName = extracted.charAt(0).toUpperCase() + extracted.slice(1);
        }
      }
    }

    // If still no type detected, but customer is present and amount is present, default to Udhar (most common voice usecase in Kirana)
    if (!detectedType && customerName && extractedAmount) {
      detectedType = 'credit';
    } else if (!detectedType && extractedAmount && !customerName) {
      detectedType = 'sale';
    }

    return {
      action: 'TRANSACTION_INTENT',
      type: detectedType,
      amount: extractedAmount,
      customer: matchedCustomer,
      customerName: customerName || (matchedCustomer ? matchedCustomer.name : ''),
      isComplete: Boolean(extractedAmount && (detectedType === 'sale' || detectedType === 'expense' || customerName)),
      rawText
    };
  }

  handleFinalTranscript(transcript) {
    if (this.onParsedCommand) {
      this.onParsedCommand(transcript);
    }
  }
}

window.VoiceAssistantEngine = VoiceAssistantEngine;
