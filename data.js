// Hisaab Bol - Translations, Demo Data & Helper Logic

const TRANSLATIONS = {
  gu: {
    appName: "હિસાબ બોલ",
    tagline: "તમારી દુકાનનો પોતાનો હિસાબી મિત્ર",
    greeting: "નમસ્તે શેઠજી! 🙏",
    heading: "કહો શેઠજી, આજે શું હિસાબ કરવો છે?",
    listenPrompt: "બોલો શેઠજી, હું સાંભળું છું...",
    listening: "ધ્યાનથી સાંભળી રહ્યો છું...",
    micTapToSpeak: "બોલવા માટે માઇક દબાવો",
    micListening: "સાંભળી રહ્યો છું... બોલો",
    quickStats: {
      todaySales: "આજનું વેચાણ",
      totalUdhar: "ગ્રાહકોનું કુલ ઉધાર",
      todayExpense: "આજનો ખર્ચ",
      totalCustomers: "કુલ ખાતા (ગ્રાહક)",
      netCash: "હાથ પર રોકડ"
    },
    quickActions: {
      sale: "વેચાણ",
      udhar: "ઉધાર આપ્યું",
      jama: "જમા મળ્યું",
      kharch: "ખર્ચ",
      aajNoHisaab: "આજનો હિસાબ"
    },
    nav: {
      home: "ઘર",
      sales: "વેચાણ",
      udhar: "ઉધાર",
      kharch: "ખર્ચ",
      transactions: "વ્યવહારો",
      reports: "અહેવાલ"
    },
    modals: {
      confirmTransactionTitle: "હિસાબની પુષ્ટિ (Confirmation)",
      confirmAsk: "શેઠજી, આ વિગત બરાબર છે ને?",
      customerName: "ગ્રાહકનું નામ",
      amount: "રકમ (₹)",
      type: "પ્રકાર",
      note: "વિગત / નોંધ",
      category: "શ્રેણી (Category)",
      date: "તારીખ",
      confirmBtn: "હા, સાચવી લો (Confirm)",
      cancelBtn: "ના, રદ કરો (Cancel)",
      saveBtn: "સાચવો",
      addCustomer: "નવા ગ્રાહક ઉમેરો",
      phone: "મોબાઇલ નંબર",
      clearAll: "બધો ડેટા રીસેટ કરવો છે?"
    },
    types: {
      sale: "રોકડ વેચાણ",
      credit: "ઉધાર આપ્યું (Credit)",
      payment: "જમા મળ્યું (Payment)",
      expense: "દુકાન ખર્ચ"
    },
    voiceResponses: {
      greeting: "નમસ્તે શેઠજી! આજે શું હિસાબ કરવો છે?",
      askConfirmation: (name, amount, type) => `શેઠજી, ${name ? name + 'ના ખાતામાં ' : ''}${amount} રૂપિયા ${type} ઉમેરું?`,
      savedSuccess: (name, amount) => `બરાબર શેઠજી, ${amount} રૂપિયા ${name ? name + 'ના ખાતામાં ' : ''}ઉમેરાઈ ગયા છે. ચિંતા ના કરો, હિસાબ સાચવી લીધો છે.`,
      customerBalance: (name, balance) => balance > 0 
        ? `શેઠજી, ${name} પાસેથી ${balance} રૂપિયા લેવાના બાકી છે.` 
        : (balance < 0 ? `શેઠજી, ${name}ના ખાતામાં ${Math.abs(balance)} રૂપિયા જમા બોલે છે.` : `શેઠજી, ${name}નો હિસાબ ચોખ્ખો છે. કશું બાકી નથી.`),
      dailySummary: (sales, expense, udharGiven, jamaReceived, totalUdhar) => 
        `શેઠજી, આજનો હિસાબ સાંભળો: આજનું રોકડ વેચાણ ${sales} રૂપિયા છે, આજનો ખર્ચ ${expense} રૂપિયા થયો છે. આજે ${udharGiven} રૂપિયા ઉધાર આપ્યા અને ${jamaReceived} રૂપિયા જમા આવ્યા. અને દુકાનનું કુલ બાકી ઉધાર ${totalUdhar} રૂપિયા છે.`,
      unclearRepeat: "માફ કરજો શેઠજી, રકમ કે વિગત બરાબર સંભળાઈ નહીં. કૃપા કરીને ફરીથી સ્પષ્ટ બોલો.",
      cancelled: "ઠીક છે શેઠજી, રદ કરી દીધું.",
      errorSpeech: "માઇક્રોફોન શરૂ કરવામાં મુશ્કેલી થઈ. તમે મેન્યુઅલ પણ લખી શકો છો."
    },
    assistantPhrases: [
      "જી શેઠજી",
      "બરાબર શેઠજી",
      "ચિંતા ના કરો, હિસાબ સાચવી લીધો છે.",
      "શેઠજી, આ રકમ એકવાર ચકાસી લેશો?"
    ],
    demoBadge: "નમૂનાનો ડેટા (ડેમો)",
    switchLang: "ભાષા બદલો",
    searchPlaceholder: "ગ્રાહક અથવા વિગત શોધો...",
    emptyHistory: "હજી સુધી કોઈ હિસાબ નથી નોંધાયો.",
    deleteConfirm: "શું તમે ખરેખર આ એન્ટ્રી કાઢી નાખવા માંગો છો?"
  },

  hi: {
    appName: "हिसाब बोल",
    tagline: "आपकी दुकान का अपना मुनीम मित्र",
    greeting: "नमस्ते सेठजी! 🙏",
    heading: "कहिए सेठजी, आज क्या हिसाब करना है?",
    listenPrompt: "बोलिए सेठजी, मैं सुन रहा हूँ...",
    listening: "ध्यान से सुन रहा हूँ...",
    micTapToSpeak: "बोलने के लिए माइक दबाएँ",
    micListening: "सुन रहा हूँ... बोलिए",
    quickStats: {
      todaySales: "आज की बिक्री",
      totalUdhar: "ग्राहकों का कुल उधार",
      todayExpense: "आज का खर्च",
      totalCustomers: "कुल खाते (ग्राहक)",
      netCash: "हाथ में नकद"
    },
    quickActions: {
      sale: "बिक्री",
      udhar: "उधार दिया",
      jama: "जमा मिला",
      kharch: "खर्च",
      aajNoHisaab: "आज का हिसाब"
    },
    nav: {
      home: "होम",
      sales: "बिक्री",
      udhar: "उधार",
      kharch: "खर्च",
      transactions: "लेन-देन",
      reports: "रिपोर्ट"
    },
    modals: {
      confirmTransactionTitle: "हिसाब की पुष्टि (Confirmation)",
      confirmAsk: "सेठजी, क्या यह विवरण सही है?",
      customerName: "ग्राहक का नाम",
      amount: "रकम (₹)",
      type: "प्रकार",
      note: "विवरण / नोट",
      category: "श्रेणी (Category)",
      date: "तारीख",
      confirmBtn: "हाँ, सेव करें (Confirm)",
      cancelBtn: "नहीं, रद्द करें (Cancel)",
      saveBtn: "सेव करें",
      addCustomer: "नया ग्राहक जोड़ें",
      phone: "मोबाइल नंबर",
      clearAll: "सारा डेटा रीसेट करें?"
    },
    types: {
      sale: "नकद बिक्री",
      credit: "उधार दिया (Credit)",
      payment: "जमा मिला (Payment)",
      expense: "दुकान खर्च"
    },
    voiceResponses: {
      greeting: "नमस्ते सेठजी! आज क्या हिसाब करना है?",
      askConfirmation: (name, amount, type) => `सेठजी, ${name ? name + ' के खाते में ' : ''}${amount} रुपये ${type} जोड़ दूँ?`,
      savedSuccess: (name, amount) => `ठीक है सेठजी, ${amount} रुपये ${name ? name + ' के खाते में ' : ''}जोड़ दिए गए हैं। चिंता मत कीजिए, हिसाब सुरक्षित है।`,
      customerBalance: (name, balance) => balance > 0 
        ? `सेठजी, ${name} से ${balance} रुपये लेने बाकी हैं।` 
        : (balance < 0 ? `सेठजी, ${name} के खाते में ${Math.abs(balance)} रुपये जमा हैं।` : `सेठजी, ${name} का हिसाब चुकता है। कुछ बाकी नहीं है।`),
      dailySummary: (sales, expense, udharGiven, jamaReceived, totalUdhar) => 
        `सेठजी, आज का हिसाब सुनिए: आज की नकद बिक्री ${sales} रुपये है, आज का खर्च ${expense} रुपये हुआ है। आज ${udharGiven} रुपये उधार दिए और ${jamaReceived} रुपये जमा आए। और कुल बाकी उधारी ${totalUdhar} रुपये है।`,
      unclearRepeat: "माफ़ कीजिए सेठजी, रकम या विवरण स्पष्ट समझ नहीं आया। कृपया दोबारा बोलिए।",
      cancelled: "ठीक है सेठजी, रद्द कर दिया।",
      errorSpeech: "माइक शुरू करने में समस्या आई। आप लिखकर भी जोड़ सकते हैं।"
    },
    assistantPhrases: [
      "जी सेठजी",
      "ठीक है सेठजी",
      "चिंता मत कीजिए, हिसाब सुरक्षित है।",
      "सेठजी, यह रकम एक बार जाँच लें?"
    ],
    demoBadge: "डेमो डेटा",
    switchLang: "भाषा बदलें",
    searchPlaceholder: "ग्राहक या विवरण खोजें...",
    emptyHistory: "अभी तक कोई हिसाब दर्ज नहीं हुआ है।",
    deleteConfirm: "क्या आप वाकई इसे हटाना चाहते हैं?"
  },

  en: {
    appName: "Hisaab Bol",
    tagline: "Your friendly voice shop accountant",
    greeting: "Namaste Shethji! 🙏",
    heading: "Tell me Shethji, what transaction shall we record today?",
    listenPrompt: "Speak Shethji, I am listening...",
    listening: "Listening carefully...",
    micTapToSpeak: "Tap mic to speak",
    micListening: "Listening... speak now",
    quickStats: {
      todaySales: "Today's Sales",
      totalUdhar: "Total Customer Due",
      todayExpense: "Today's Expense",
      totalCustomers: "Total Customers",
      netCash: "Net Cash"
    },
    quickActions: {
      sale: "Cash Sale",
      udhar: "Credit (Udhar)",
      jama: "Payment Received",
      kharch: "Shop Expense",
      aajNoHisaab: "Today's Summary"
    },
    nav: {
      home: "Home",
      sales: "Sales",
      udhar: "Credit",
      kharch: "Expenses",
      transactions: "Transactions",
      reports: "Reports"
    },
    modals: {
      confirmTransactionTitle: "Confirm Transaction",
      confirmAsk: "Shethji, please confirm if details are correct:",
      customerName: "Customer Name",
      amount: "Amount (₹)",
      type: "Type",
      note: "Note / Description",
      category: "Category",
      date: "Date",
      confirmBtn: "Yes, Save it",
      cancelBtn: "No, Cancel",
      saveBtn: "Save",
      addCustomer: "Add New Customer",
      phone: "Phone Number",
      clearAll: "Reset all data to demo?"
    },
    types: {
      sale: "Cash Sale",
      credit: "Credit Given",
      payment: "Payment Received",
      expense: "Shop Expense"
    },
    voiceResponses: {
      greeting: "Namaste Shethji! How can I help with accounts today?",
      askConfirmation: (name, amount, type) => `Shethji, shall I add ${amount} rupees ${type} to ${name || 'sales'}?`,
      savedSuccess: (name, amount) => `Done Shethji, ${amount} rupees saved successfully. Do not worry, hisaab is safe.`,
      customerBalance: (name, balance) => balance > 0 
        ? `Shethji, ${balance} rupees are pending to receive from ${name}.` 
        : (balance < 0 ? `Shethji, ${name} has advance deposit of ${Math.abs(balance)} rupees.` : `Shethji, account of ${name} is completely settled.`),
      dailySummary: (sales, expense, udharGiven, jamaReceived, totalUdhar) => 
        `Shethji, here is today's summary: Today's cash sales ₹${sales}, expenses ₹${expense}. Credit given today is ₹${udharGiven} and payment received is ₹${jamaReceived}. Total pending customer udhar is ₹${totalUdhar}.`,
      unclearRepeat: "Sorry Shethji, could not catch the exact amount or customer. Please speak again clearly.",
      cancelled: "Okay Shethji, cancelled as requested.",
      errorSpeech: "Speech recognition error. You can also enter details manually."
    },
    assistantPhrases: [
      "Ji Shethji",
      "Understood Shethji",
      "Do not worry, hisaab is safely recorded.",
      "Shethji, would you like to verify this amount?"
    ],
    demoBadge: "Demo Sample Data",
    switchLang: "Language",
    searchPlaceholder: "Search customer or item...",
    emptyHistory: "No transactions recorded yet.",
    deleteConfirm: "Are you sure you want to delete this record?"
  }
};

// Initial realistic demo data for Indian Kirana Shop
const INITIAL_CUSTOMERS = [
  { id: 'c1', name: 'રમેશભાઈ', nameHi: 'रमेश भाई', nameEn: 'Ramesh Patel', phone: '98250 12345', isDemo: true, address: 'ગાંધી ચોક' },
  { id: 'c2', name: 'સુરેશભાઈ', nameHi: 'सुरेश भाई', nameEn: 'Suresh Shah', phone: '98980 54321', isDemo: true, address: 'સ્ટેશન રોડ' },
  { id: 'c3', name: 'મહેશભાઈ', nameHi: 'महेश भाई', nameEn: 'Mahesh Joshi', phone: '94260 98765', isDemo: true, address: 'નવરંગ સોસાયટી' }
];

const getTodayDateStr = () => new Date().toISOString().split('T')[0];
const getYesterdayDateStr = () => {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return d.toISOString().split('T')[0];
};

const INITIAL_TRANSACTIONS = [
  // Previous / Today's sample transactions
  {
    id: 'tx-1',
    date: getYesterdayDateStr(),
    time: '10:30 AM',
    type: 'credit', // Udhar given
    customerId: 'c1',
    customerName: 'રમેશભાઈ',
    amount: 500,
    note: 'તેલનો ડબ્બો અને ખાંડ (ઉધાર)',
    isDemo: true
  },
  {
    id: 'tx-2',
    date: getYesterdayDateStr(),
    time: '04:15 PM',
    type: 'sale', // Cash sale
    customerId: null,
    customerName: 'રોકડ ગ્રાહક',
    amount: 1450,
    note: 'સાંજના પરચુરણ કરિયાણા વેચાણ',
    isDemo: true
  },
  {
    id: 'tx-3',
    date: getTodayDateStr(),
    time: '08:45 AM',
    type: 'sale',
    customerId: null,
    customerName: 'સવારનું વેચાણ',
    amount: 1200,
    note: 'દૂધ, ચા અને બિસ્કિટ વેચાણ',
    isDemo: true
  },
  {
    id: 'tx-4',
    date: getTodayDateStr(),
    time: '11:15 AM',
    type: 'credit',
    customerId: 'c2',
    customerName: 'સુરેશભાઈ',
    amount: 750,
    note: 'ઘઉંનો લોટ અને મસાલા (ઉધાર)',
    isDemo: true
  },
  {
    id: 'tx-5',
    date: getTodayDateStr(),
    time: '12:30 PM',
    type: 'payment', // Jama received
    customerId: 'c1',
    customerName: 'રમેશભાઈ',
    amount: 200,
    note: 'ગૂગલ પે દ્વારા જમા આપ્યા',
    isDemo: true
  },
  {
    id: 'tx-6',
    date: getTodayDateStr(),
    time: '02:00 PM',
    type: 'expense',
    customerId: null,
    customerName: 'દુકાન ખર્ચ',
    amount: 150,
    category: 'ચા-નાસ્તો',
    note: 'દુકાનનો ચા-નાસ્તો',
    isDemo: true
  },
  {
    id: 'tx-7',
    date: getTodayDateStr(),
    time: '03:30 PM',
    type: 'credit',
    customerId: 'c3',
    customerName: 'મહેશભાઈ',
    amount: 420,
    note: 'સાબુ અને શેમ્પૂ',
    isDemo: true
  }
];

window.HisaabData = {
  TRANSLATIONS,
  INITIAL_CUSTOMERS,
  INITIAL_TRANSACTIONS,
  getTodayDateStr
};
