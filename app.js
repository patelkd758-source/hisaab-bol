// Hisaab Bol - Complete React Mobile-First Application
const { useState, useEffect, useRef, useMemo } = React;

const AppTranslations = window.HisaabData.TRANSLATIONS;
const AppInitialCustomers = window.HisaabData.INITIAL_CUSTOMERS;
const AppInitialTransactions = window.HisaabData.INITIAL_TRANSACTIONS;
const appGetTodayDateStr = window.HisaabData.getTodayDateStr;
const AppVoiceEngine = window.VoiceAssistantEngine;

// Storage keys
const STORAGE_KEYS = {
  LANG: 'hisaab_bol_lang',
  CUSTOMERS: 'hisaab_bol_customers_v1',
  TRANSACTIONS: 'hisaab_bol_transactions_v1',
  SETTINGS: 'hisaab_bol_settings_v1'
};

function App() {
  // 1. Language state (Default: Gujarati 'gu')
  const [lang, setLang] = useState(() => localStorage.getItem(STORAGE_KEYS.LANG) || 'gu');
  const t = AppTranslations[lang] || AppTranslations.gu;

  // 2. Navigation State ('home', 'sales', 'udhar', 'kharch', 'transactions', 'reports')
  const [activeTab, setActiveTab] = useState('home');

  // 3. Customers and Transactions persistent state
  const [customers, setCustomers] = useState(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.CUSTOMERS);
    return saved ? JSON.parse(saved) : AppInitialCustomers;
  });

  const [transactions, setTransactions] = useState(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.TRANSACTIONS);
    return saved ? JSON.parse(saved) : AppInitialTransactions;
  });

  // Sync with LocalStorage
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.LANG, lang);
  }, [lang]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.CUSTOMERS, JSON.stringify(customers));
  }, [customers]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(transactions));
  }, [transactions]);

  // 4. Voice Engine Setup
  const [voiceEngine] = useState(() => new AppVoiceEngine());
  const [isListening, setIsListening] = useState(false);
  const [spokenTranscript, setSpokenTranscript] = useState('');
  const [assistantMessage, setAssistantMessage] = useState(t.greeting);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [micSupported, setMicSupported] = useState(true);

  // 5. Voice & Manual Modal States
  const [confirmModal, setConfirmModal] = useState({
    isOpen: false,
    type: 'credit', // 'credit', 'sale', 'payment', 'expense'
    amount: '',
    customerId: '',
    customerName: '',
    note: '',
    category: 'દુકાન ખર્ચ',
    isVoiceTriggered: false
  });

  const [customerModal, setCustomerModal] = useState({
    isOpen: false,
    name: '',
    phone: '',
    address: ''
  });

  const [dailySummaryModal, setDailySummaryModal] = useState({
    isOpen: false,
    data: null
  });

  const [viewCustomerDetails, setViewCustomerDetails] = useState(null); // Customer detail view
  const [searchQuery, setSearchQuery] = useState('');

  // Setup Voice Engine callbacks
  useEffect(() => {
    voiceEngine.setLanguage(lang);

    voiceEngine.onStateChange = (listening) => {
      setIsListening(listening);
    };

    voiceEngine.onTranscript = (transcript, isFinal) => {
      setSpokenTranscript(transcript);
    };

    voiceEngine.onError = (err) => {
      setIsListening(false);
      if (err === 'not_supported') {
        setMicSupported(false);
        setAssistantMessage(t.voiceResponses.errorSpeech);
      } else if (err === 'not-allowed') {
        setAssistantMessage("માઇક્રોફોનની પરવાનગી આપો શેઠજી.");
      } else {
        setAssistantMessage(t.voiceResponses.unclearRepeat);
      }
    };

    voiceEngine.onParsedCommand = (transcript) => {
      handleSpokenCommand(transcript);
    };
  }, [lang, customers, transactions, confirmModal]);

  // Voice Assistant speech helper
  const speakAssistant = (text, callback) => {
    setIsSpeaking(true);
    setAssistantMessage(text);
    voiceEngine.speak(text, () => {
      setIsSpeaking(false);
      if (callback) callback();
    });
  };

  // 6. Handle Spoken Voice Commands with Friendly Logic
  const handleSpokenCommand = (transcript) => {
    const parsed = voiceEngine.parseCommand(transcript, customers);

    // If confirmation modal is open and user says "હા" (Yes) or "ના" (No)
    if (confirmModal.isOpen) {
      if (parsed.action === 'CONFIRM') {
        commitTransaction(confirmModal);
        return;
      }
      if (parsed.action === 'CANCEL') {
        setConfirmModal(prev => ({ ...prev, isOpen: false }));
        speakAssistant(t.voiceResponses.cancelled);
        return;
      }
    }

    // Daily Summary Intent ("આજનો હિસાબ સંભળાવ")
    if (parsed.action === 'DAILY_SUMMARY') {
      const summary = calculateDailySummary();
      setDailySummaryModal({ isOpen: true, data: summary });
      const speechText = t.voiceResponses.dailySummary(
        summary.todaySales,
        summary.todayExpense,
        summary.todayUdharGiven,
        summary.todayJamaReceived,
        summary.totalUdharPending
      );
      speakAssistant(speechText);
      return;
    }

    // Customer Balance Enquiry Intent ("રમેશના કેટલા રૂપિયા બાકી છે?")
    if (parsed.action === 'BALANCE_ENQUIRY') {
      if (parsed.customer) {
        const bal = getCustomerBalance(parsed.customer.id);
        const speech = t.voiceResponses.customerBalance(parsed.customer.name, bal);
        speakAssistant(speech);
        setViewCustomerDetails(parsed.customer);
      } else {
        const unknownName = parsed.rawText.replace(/કેટલા|રૂપિયા|બાકી|છે|પૈસા/g, '').trim();
        speakAssistant(`શેઠજી, ${unknownName || 'આ'} ગ્રાહકનું ખાતું મળ્યું નથી. શું નવું ખાતું ખોલવું છે?`);
      }
      return;
    }

    // Transaction Intent ("રમેશને ૫૦૦ રૂપિયા ઉધાર આપ્યા")
    if (parsed.action === 'TRANSACTION_INTENT') {
      if (parsed.isComplete && parsed.amount) {
        // Open confirmation dialog and ask voice confirmation
        const typeLabel = parsed.type === 'credit' ? t.types.credit : (parsed.type === 'payment' ? t.types.payment : (parsed.type === 'expense' ? t.types.expense : t.types.sale));
        const custName = parsed.customerName || (parsed.customer ? parsed.customer.name : '');
        
        setConfirmModal({
          isOpen: true,
          type: parsed.type || 'credit',
          amount: parsed.amount,
          customerId: parsed.customer ? parsed.customer.id : '',
          customerName: custName,
          note: `બોલીને નોંધાયેલ: "${transcript}"`,
          category: 'દુકાન ખર્ચ',
          isVoiceTriggered: true
        });

        const promptText = t.voiceResponses.askConfirmation(custName, parsed.amount, typeLabel);
        speakAssistant(promptText);
      } else {
        // Unclear or missing amount
        speakAssistant(t.voiceResponses.unclearRepeat);
      }
    }
  };

  // Toggle Voice Listening
  const toggleListening = () => {
    if (isListening) {
      voiceEngine.stopListening();
    } else {
      setSpokenTranscript('');
      setAssistantMessage(t.listenPrompt);
      voiceEngine.startListening();
    }
  };

  // 7. Core Calculations
  const todayStr = appGetTodayDateStr();

  // Summary statistics for Home & Reports
  const stats = useMemo(() => {
    let todaySales = 0;
    let todayExpense = 0;
    let todayUdharGiven = 0;
    let todayJamaReceived = 0;

    transactions.forEach(tx => {
      const isToday = tx.date === todayStr;
      if (isToday) {
        if (tx.type === 'sale') todaySales += Number(tx.amount);
        if (tx.type === 'expense') todayExpense += Number(tx.amount);
        if (tx.type === 'credit') todayUdharGiven += Number(tx.amount);
        if (tx.type === 'payment') todayJamaReceived += Number(tx.amount);
      }
    });

    // Total outstanding customer credit
    let totalUdharPending = 0;
    customers.forEach(cust => {
      const bal = getCustomerBalance(cust.id);
      if (bal > 0) totalUdharPending += bal;
    });

    return {
      todaySales,
      todayExpense,
      todayUdharGiven,
      todayJamaReceived,
      totalUdharPending,
      totalCustomers: customers.length,
      netCashToday: todaySales + todayJamaReceived - todayExpense
    };
  }, [transactions, customers, todayStr]);

  function getCustomerBalance(customerId) {
    let balance = 0;
    transactions.forEach(tx => {
      if (tx.customerId === customerId) {
        if (tx.type === 'credit') balance += Number(tx.amount);
        if (tx.type === 'payment') balance -= Number(tx.amount);
      }
    });
    return balance;
  }

  function calculateDailySummary() {
    return {
      date: todayStr,
      todaySales: stats.todaySales,
      todayExpense: stats.todayExpense,
      todayUdharGiven: stats.todayUdharGiven,
      todayJamaReceived: stats.todayJamaReceived,
      totalUdharPending: stats.totalUdharPending,
      netCash: stats.netCashToday
    };
  }

  // Commit verified transaction
  const commitTransaction = (modalData) => {
    const amountNum = parseFloat(modalData.amount);
    if (!amountNum || amountNum <= 0) {
      alert("કૃપા કરીને સાચી રકમ દાખલ કરો.");
      return;
    }

    let customerId = modalData.customerId;
    let customerName = modalData.customerName;

    // If new customer name was entered in Udhar / Payment
    if ((modalData.type === 'credit' || modalData.type === 'payment') && !customerId && customerName) {
      const newCust = {
        id: 'c_' + Date.now(),
        name: customerName,
        phone: '',
        isDemo: false
      };
      setCustomers(prev => [newCust, ...prev]);
      customerId = newCust.id;
    }

    const newTx = {
      id: 'tx_' + Date.now(),
      date: todayStr,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      type: modalData.type,
      customerId: customerId || null,
      customerName: customerName || (modalData.type === 'sale' ? 'રોકડ વેચાણ' : 'દુકાન ખર્ચ'),
      amount: amountNum,
      category: modalData.category || 'સામાન્ય',
      note: modalData.note || '',
      isDemo: false
    };

    setTransactions(prev => [newTx, ...prev]);
    setConfirmModal(prev => ({ ...prev, isOpen: false }));

    // Speak confirmation
    const successMsg = t.voiceResponses.savedSuccess(customerName, amountNum);
    speakAssistant(successMsg);
  };

  // Add new customer manually
  const saveNewCustomer = () => {
    if (!customerModal.name.trim()) {
      alert("ગ્રાહકનું નામ જરૂરી છે.");
      return;
    }
    const newCust = {
      id: 'c_' + Date.now(),
      name: customerModal.name.trim(),
      phone: customerModal.phone.trim(),
      address: customerModal.address.trim(),
      isDemo: false
    };
    setCustomers(prev => [newCust, ...prev]);
    setCustomerModal({ isOpen: false, name: '', phone: '', address: '' });
    speakAssistant(`શેઠજી, ${newCust.name}નું નવું ખાતું સફળતાપૂર્વક ખુલી ગયું છે.`);
  };

  // Delete transaction with confirmation
  const deleteTransaction = (id) => {
    if (window.confirm(t.deleteConfirm)) {
      setTransactions(prev => prev.filter(item => item.id !== id));
      speakAssistant("શેઠજી, હિસાબ સફળતાપૂર્વક કાઢી નાખ્યો છે.");
    }
  };

  // Reset to Demo Data
  const resetDemoData = () => {
    if (window.confirm(t.modals.clearAll)) {
      setCustomers(AppInitialCustomers);
      setTransactions(AppInitialTransactions);
      speakAssistant("શેઠજી, ડેમો ડેટા ફરીથી સેટ થઈ ગયો છે.");
    }
  };

  return (
    <div className="flex flex-col min-h-screen bg-slate-100 font-sans">
      {/* Top Header Bar */}
      <header className="sticky top-0 z-30 bg-emerald-800 text-white shadow-md border-b border-emerald-900">
        <div className="max-w-xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-700/80 border border-emerald-500/30 flex items-center justify-center text-xl shadow-inner">
              📒
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h1 className="font-bold text-lg leading-tight tracking-wide font-gujarati">{t.appName}</h1>
                <span className="bg-emerald-600/70 text-emerald-100 text-[10px] px-1.5 py-0.5 rounded font-medium">2026 PRO</span>
              </div>
              <p className="text-emerald-200 text-xs font-gujarati">{t.tagline}</p>
            </div>
          </div>

          {/* Language Selector & Reset */}
          <div className="flex items-center space-x-2">
            <select
              value={lang}
              onChange={(e) => {
                setLang(e.target.value);
                voiceEngine.setLanguage(e.target.value);
              }}
              className="bg-emerald-700 text-white text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-400 cursor-pointer"
            >
              <option value="gu">ગુજરાતી (GU)</option>
              <option value="hi">हिन्दी (HI)</option>
              <option value="en">English (EN)</option>
            </select>

            <button
              onClick={resetDemoData}
              title="રીસેટ ડેમો"
              className="w-8 h-8 rounded-lg bg-emerald-700/60 hover:bg-emerald-700 text-emerald-100 flex items-center justify-center text-xs"
            >
              <i className="fa-solid fa-rotate-right"></i>
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-xl w-full mx-auto pb-24 overflow-y-auto custom-scrollbar">
        {/* Friendly AI Voice Assistant Card (Always accessible) */}
        <div className="p-4">
          <div className="bg-gradient-to-br from-emerald-900 via-emerald-800 to-teal-900 text-white rounded-2xl p-5 shadow-lg border border-emerald-700/50 relative overflow-hidden">
            {/* Background decorative pattern */}
            <div className="absolute right-[-20px] bottom-[-20px] opacity-10 text-9xl pointer-events-none">
              <i className="fa-solid fa-microphone-lines"></i>
            </div>

            {/* Greeting & Header */}
            <div className="flex items-start justify-between">
              <div>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-700/80 text-emerald-200 border border-emerald-600/40 mb-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 mr-1.5 animate-pulse"></span>
                  શેઠજીનો હિસાબી મિત્ર
                </span>
                <h2 className="text-xl font-bold font-gujarati tracking-wide">{t.greeting}</h2>
                <p className="text-emerald-100/90 text-sm font-gujarati mt-0.5">{t.heading}</p>
              </div>

              {/* Speaker status icon */}
              {isSpeaking && (
                <div className="flex items-center space-x-1 bg-emerald-700/70 px-2 py-1 rounded-full text-xs text-emerald-200 animate-pulse">
                  <i className="fa-solid fa-volume-high"></i>
                  <span>બોલી રહ્યો છે...</span>
                </div>
              )}
            </div>

            {/* Live Assistant Response Box */}
            <div className="mt-4 bg-emerald-950/50 backdrop-blur-sm rounded-xl p-3.5 border border-emerald-600/30">
              <div className="flex items-start space-x-2.5">
                <div className="text-emerald-400 mt-0.5 text-base">
                  <i className="fa-solid fa-comment-dots"></i>
                </div>
                <div className="flex-1">
                  <p className="text-sm font-medium font-gujarati leading-relaxed text-emerald-50">
                    {assistantMessage}
                  </p>
                  {spokenTranscript && (
                    <div className="mt-2 text-xs text-emerald-300/90 bg-emerald-900/60 rounded px-2 py-1 border border-emerald-700/40">
                      <span className="font-semibold text-emerald-200">તમે બોલ્યા:</span> "{spokenTranscript}"
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Big Attractive Voice Button & Quick Spoken Samples */}
            <div className="mt-5 flex flex-col items-center">
              <div className="relative">
                {isListening && (
                  <div className="absolute inset-0 rounded-full bg-emerald-400 opacity-75 mic-pulse"></div>
                )}
                <button
                  onClick={toggleListening}
                  className={`relative w-20 h-20 rounded-full flex flex-col items-center justify-center shadow-2xl transition-all duration-300 transform active:scale-95 ${
                    isListening
                      ? 'bg-red-500 text-white ring-4 ring-red-300 animate-bounce'
                      : 'bg-emerald-500 hover:bg-emerald-400 text-white ring-4 ring-emerald-300/50'
                  }`}
                >
                  <i className={`fa-solid ${isListening ? 'fa-stop text-2xl' : 'fa-microphone text-3xl'}`}></i>
                  <span className="text-[10px] font-bold mt-1 tracking-wider uppercase font-gujarati">
                    {isListening ? 'રોકો' : 'બોલો'}
                  </span>
                </button>
              </div>

              <p className="text-xs text-emerald-200 mt-2 font-gujarati text-center">
                {isListening ? t.micListening : t.micTapToSpeak}
              </p>

              {/* Voice Prompt Suggestions Carousel */}
              <div className="mt-3.5 w-full">
                <p className="text-[11px] text-emerald-300 font-semibold mb-1.5 flex items-center justify-between">
                  <span>💡 બોલવાના ઉદાહરણો (ટેપ કરો અને અજમાવો):</span>
                </p>
                <div className="flex space-x-2 overflow-x-auto pb-1 custom-scrollbar text-xs">
                  <button
                    onClick={() => handleSpokenCommand("રમેશને ૫૦૦ રૂપિયા ઉધાર આપ્યા.")}
                    className="whitespace-nowrap bg-emerald-800/80 hover:bg-emerald-700/80 border border-emerald-600/50 text-emerald-100 px-3 py-1.5 rounded-lg transition"
                  >
                    "રમેશને ૫૦૦ રૂપિયા ઉધાર આપ્યા"
                  </button>
                  <button
                    onClick={() => handleSpokenCommand("સુરેશ પાસેથી ૨૦૦ રૂપિયા જમા મળ્યા.")}
                    className="whitespace-nowrap bg-emerald-800/80 hover:bg-emerald-700/80 border border-emerald-600/50 text-emerald-100 px-3 py-1.5 rounded-lg transition"
                  >
                    "સુરેશ પાસેથી ૨૦૦ જમા મળ્યા"
                  </button>
                  <button
                    onClick={() => handleSpokenCommand("આજનો હિસાબ સંભળાવ.")}
                    className="whitespace-nowrap bg-amber-600/80 hover:bg-amber-500 border border-amber-400 text-white px-3 py-1.5 rounded-lg transition font-semibold"
                  >
                    🎙️ "આજનો હિસાબ સંભળાવ"
                  </button>
                  <button
                    onClick={() => handleSpokenCommand("રમેશના કેટલા રૂપિયા બાકી છે?")}
                    className="whitespace-nowrap bg-emerald-800/80 hover:bg-emerald-700/80 border border-emerald-600/50 text-emerald-100 px-3 py-1.5 rounded-lg transition"
                  >
                    "રમેશના કેટલા બાકી છે?"
                  </button>
                  <button
                    onClick={() => handleSpokenCommand("ચા નાસ્તો ૧૫૦ રૂપિયા ખર્ચ")}
                    className="whitespace-nowrap bg-emerald-800/80 hover:bg-emerald-700/80 border border-emerald-600/50 text-emerald-100 px-3 py-1.5 rounded-lg transition"
                  >
                    "ચા નાસ્તો ૧૫૦ ખર્ચ"
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Tab View Content Rendering */}
        {activeTab === 'home' && (
          <HomeView
            t={t}
            stats={stats}
            transactions={transactions}
            setActiveTab={setActiveTab}
            setConfirmModal={setConfirmModal}
            setDailySummaryModal={setDailySummaryModal}
            calculateDailySummary={calculateDailySummary}
            speakAssistant={speakAssistant}
            deleteTransaction={deleteTransaction}
          />
        )}

        {activeTab === 'sales' && (
          <SalesView
            t={t}
            stats={stats}
            transactions={transactions.filter(x => x.type === 'sale')}
            setConfirmModal={setConfirmModal}
            deleteTransaction={deleteTransaction}
          />
        )}

        {activeTab === 'udhar' && (
          <UdharView
            t={t}
            stats={stats}
            customers={customers}
            transactions={transactions}
            getCustomerBalance={getCustomerBalance}
            setConfirmModal={setConfirmModal}
            setCustomerModal={setCustomerModal}
            viewCustomerDetails={viewCustomerDetails}
            setViewCustomerDetails={setViewCustomerDetails}
            deleteTransaction={deleteTransaction}
          />
        )}

        {activeTab === 'kharch' && (
          <KharchView
            t={t}
            stats={stats}
            transactions={transactions.filter(x => x.type === 'expense')}
            setConfirmModal={setConfirmModal}
            deleteTransaction={deleteTransaction}
          />
        )}

        {activeTab === 'transactions' && (
          <TransactionsView
            t={t}
            transactions={transactions}
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            deleteTransaction={deleteTransaction}
          />
        )}

        {activeTab === 'reports' && (
          <ReportsView
            t={t}
            stats={stats}
            transactions={transactions}
            customers={customers}
            getCustomerBalance={getCustomerBalance}
            calculateDailySummary={calculateDailySummary}
            speakAssistant={speakAssistant}
          />
        )}
      </main>

      {/* Modern Sticky Bottom Navigation Bar */}
      <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 z-40 shadow-lg">
        <div className="max-w-xl mx-auto flex items-center justify-around py-2">
          <NavButton
            active={activeTab === 'home'}
            onClick={() => { setActiveTab('home'); setViewCustomerDetails(null); }}
            icon="fa-house"
            label={t.nav.home}
          />
          <NavButton
            active={activeTab === 'sales'}
            onClick={() => { setActiveTab('sales'); setViewCustomerDetails(null); }}
            icon="fa-bag-shopping"
            label={t.nav.sales}
          />
          <NavButton
            active={activeTab === 'udhar'}
            onClick={() => { setActiveTab('udhar'); setViewCustomerDetails(null); }}
            icon="fa-book-bookmark"
            label={t.nav.udhar}
          />
          <NavButton
            active={activeTab === 'kharch'}
            onClick={() => { setActiveTab('kharch'); setViewCustomerDetails(null); }}
            icon="fa-receipt"
            label={t.nav.kharch}
          />
          <NavButton
            active={activeTab === 'transactions'}
            onClick={() => { setActiveTab('transactions'); setViewCustomerDetails(null); }}
            icon="fa-list-check"
            label={t.nav.transactions}
          />
          <NavButton
            active={activeTab === 'reports'}
            onClick={() => { setActiveTab('reports'); setViewCustomerDetails(null); }}
            icon="fa-chart-pie"
            label={t.nav.reports}
          />
        </div>
      </nav>

      {/* Confirmation Modal (Before Saving Anything) */}
      {confirmModal.isOpen && (
        <ConfirmationModal
          t={t}
          modalData={confirmModal}
          customers={customers}
          onClose={() => setConfirmModal(prev => ({ ...prev, isOpen: false }))}
          onConfirm={() => commitTransaction(confirmModal)}
          setModalData={setConfirmModal}
        />
      )}

      {/* Add New Customer Modal */}
      {customerModal.isOpen && (
        <AddCustomerModal
          t={t}
          data={customerModal}
          setData={setCustomerModal}
          onSave={saveNewCustomer}
          onClose={() => setCustomerModal({ isOpen: false, name: '', phone: '', address: '' })}
        />
      )}

      {/* Daily Summary "શેઠજીનો આજનો હિસાબ" Audio Modal */}
      {dailySummaryModal.isOpen && (
        <DailySummaryModal
          t={t}
          summary={dailySummaryModal.data || calculateDailySummary()}
          onClose={() => setDailySummaryModal({ isOpen: false, data: null })}
          speakSummary={() => {
            const s = dailySummaryModal.data || calculateDailySummary();
            const speechText = t.voiceResponses.dailySummary(
              s.todaySales,
              s.todayExpense,
              s.todayUdharGiven,
              s.todayJamaReceived,
              s.totalUdharPending
            );
            speakAssistant(speechText);
          }}
        />
      )}
    </div>
  );
}

// Subcomponents: Navigation Button
function NavButton({ active, onClick, icon, label }) {
  return (
    <button
      onClick={onClick}
      className={`flex flex-col items-center justify-center flex-1 py-1 px-1 transition-all duration-200 ${
        active ? 'text-emerald-700 font-bold scale-105' : 'text-slate-500 hover:text-slate-700'
      }`}
    >
      <div className={`w-8 h-8 rounded-full flex items-center justify-center text-base mb-0.5 ${active ? 'bg-emerald-100 text-emerald-800' : ''}`}>
        <i className={`fa-solid ${icon}`}></i>
      </div>
      <span className="text-[11px] font-gujarati tracking-tight truncate max-w-[64px]">{label}</span>
    </button>
  );
}

// -------------------------------------------------------------
// VIEW 1: HOME VIEW
// -------------------------------------------------------------
function HomeView({
  t,
  stats,
  transactions,
  setActiveTab,
  setConfirmModal,
  setDailySummaryModal,
  calculateDailySummary,
  speakAssistant,
  deleteTransaction
}) {
  return (
    <div className="px-4 space-y-4">
      {/* 4 Stat Cards */}
      <div className="grid grid-cols-2 gap-3">
        {/* Today's Sales */}
        <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-200/80 flex items-center space-x-3">
          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center text-xl shrink-0">
            <i className="fa-solid fa-arrow-trend-up"></i>
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-500 font-gujarati truncate">{t.quickStats.todaySales}</p>
            <p className="text-lg font-bold text-emerald-700">₹{stats.todaySales.toLocaleString('en-IN')}</p>
          </div>
        </div>

        {/* Total Customer Udhar */}
        <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-200/80 flex items-center space-x-3">
          <div className="w-12 h-12 rounded-xl bg-red-50 text-red-600 flex items-center justify-center text-xl shrink-0">
            <i className="fa-solid fa-hand-holding-dollar"></i>
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-500 font-gujarati truncate">{t.quickStats.totalUdhar}</p>
            <p className="text-lg font-bold text-red-600">₹{stats.totalUdharPending.toLocaleString('en-IN')}</p>
          </div>
        </div>

        {/* Today's Expenses */}
        <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-200/80 flex items-center space-x-3">
          <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center text-xl shrink-0">
            <i className="fa-solid fa-receipt"></i>
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-500 font-gujarati truncate">{t.quickStats.todayExpense}</p>
            <p className="text-lg font-bold text-amber-700">₹{stats.todayExpense.toLocaleString('en-IN')}</p>
          </div>
        </div>

        {/* Total Customers */}
        <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-200/80 flex items-center space-x-3">
          <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center text-xl shrink-0">
            <i className="fa-solid fa-users"></i>
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-500 font-gujarati truncate">{t.quickStats.totalCustomers}</p>
            <p className="text-lg font-bold text-blue-700">{stats.totalCustomers} ખાતા</p>
          </div>
        </div>
      </div>

      {/* 4 Quick Action Cards */}
      <div>
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2 px-1 font-gujarati">
          ઝડપી હિસાબ એન્ટ્રી (Quick Actions)
        </h3>
        <div className="grid grid-cols-4 gap-2">
          {/* 1. Vecharn */}
          <button
            onClick={() => setConfirmModal({
              isOpen: true,
              type: 'sale',
              amount: '',
              customerId: '',
              customerName: '',
              note: '',
              category: 'રોકડ',
              isVoiceTriggered: false
            })}
            className="bg-white hover:bg-emerald-50/50 p-3 rounded-xl border border-slate-200 shadow-sm flex flex-col items-center text-center transition group active:scale-95"
          >
            <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center text-lg mb-1.5 group-hover:bg-emerald-600 group-hover:text-white transition">
              <i className="fa-solid fa-cart-shopping"></i>
            </div>
            <span className="text-xs font-bold text-slate-700 font-gujarati">{t.quickActions.sale}</span>
          </button>

          {/* 2. Udhar */}
          <button
            onClick={() => setConfirmModal({
              isOpen: true,
              type: 'credit',
              amount: '',
              customerId: '',
              customerName: '',
              note: '',
              category: 'ઉધાર',
              isVoiceTriggered: false
            })}
            className="bg-white hover:bg-red-50/50 p-3 rounded-xl border border-slate-200 shadow-sm flex flex-col items-center text-center transition group active:scale-95"
          >
            <div className="w-10 h-10 rounded-full bg-red-100 text-red-700 flex items-center justify-center text-lg mb-1.5 group-hover:bg-red-600 group-hover:text-white transition">
              <i className="fa-solid fa-user-minus"></i>
            </div>
            <span className="text-xs font-bold text-slate-700 font-gujarati">{t.quickActions.udhar}</span>
          </button>

          {/* 3. Kharch */}
          <button
            onClick={() => setConfirmModal({
              isOpen: true,
              type: 'expense',
              amount: '',
              customerId: '',
              customerName: '',
              note: '',
              category: 'ચા-નાસ્તો',
              isVoiceTriggered: false
            })}
            className="bg-white hover:bg-amber-50/50 p-3 rounded-xl border border-slate-200 shadow-sm flex flex-col items-center text-center transition group active:scale-95"
          >
            <div className="w-10 h-10 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center text-lg mb-1.5 group-hover:bg-amber-600 group-hover:text-white transition">
              <i className="fa-solid fa-money-bill-transfer"></i>
            </div>
            <span className="text-xs font-bold text-slate-700 font-gujarati">{t.quickActions.kharch}</span>
          </button>

          {/* 4. Aaj No Hisaab */}
          <button
            onClick={() => {
              const summary = calculateDailySummary();
              setDailySummaryModal({ isOpen: true, data: summary });
              const speechText = t.voiceResponses.dailySummary(
                summary.todaySales,
                summary.todayExpense,
                summary.todayUdharGiven,
                summary.todayJamaReceived,
                summary.totalUdharPending
              );
              speakAssistant(speechText);
            }}
            className="bg-emerald-700 hover:bg-emerald-800 text-white p-3 rounded-xl border border-emerald-800 shadow-md flex flex-col items-center text-center transition active:scale-95"
          >
            <div className="w-10 h-10 rounded-full bg-emerald-600 text-white flex items-center justify-center text-lg mb-1.5">
              <i className="fa-solid fa-bullhorn"></i>
            </div>
            <span className="text-xs font-bold text-white font-gujarati">{t.quickActions.aajNoHisaab}</span>
          </button>
        </div>
      </div>

      {/* Special Feature Banner: શેઠજીનો આજનો હિસાબ */}
      <div className="bg-gradient-to-r from-amber-500 to-orange-500 rounded-2xl p-4 text-white shadow-md flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="w-12 h-12 rounded-full bg-white/20 flex items-center justify-center text-2xl backdrop-blur-sm">
            📻
          </div>
          <div>
            <h4 className="font-bold text-base font-gujarati">શેઠજીનો આજનો હિસાબ</h4>
            <p className="text-xs text-amber-100 font-gujarati">માઇકમાં બોલો: "આજનો હિસાબ સંભળાવ"</p>
          </div>
        </div>
        <button
          onClick={() => {
            const summary = calculateDailySummary();
            setDailySummaryModal({ isOpen: true, data: summary });
            const speechText = t.voiceResponses.dailySummary(
              summary.todaySales,
              summary.todayExpense,
              summary.todayUdharGiven,
              summary.todayJamaReceived,
              summary.totalUdharPending
            );
            speakAssistant(speechText);
          }}
          className="bg-white text-amber-700 font-bold px-3 py-1.5 rounded-xl text-xs shadow hover:bg-amber-50 transition active:scale-95 flex items-center space-x-1"
        >
          <i className="fa-solid fa-volume-high"></i>
          <span>સાંભળો</span>
        </button>
      </div>

      {/* Recent Activity List */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200/80 p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-bold text-slate-800 text-sm font-gujarati">તાજેતરના વ્યવહારો (Recent Transactions)</h3>
          <button
            onClick={() => setActiveTab('transactions')}
            className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 font-gujarati"
          >
            બધા જુઓ →
          </button>
        </div>

        <div className="divide-y divide-slate-100">
          {transactions.slice(0, 5).map(tx => (
            <TransactionItem
              key={tx.id}
              tx={tx}
              t={t}
              onDelete={() => deleteTransaction(tx.id)}
            />
          ))}
          {transactions.length === 0 && (
            <p className="text-center py-6 text-slate-400 text-xs font-gujarati">{t.emptyHistory}</p>
          )}
        </div>
      </div>
    </div>
  );
}

// -------------------------------------------------------------
// VIEW 2: SALES MANAGEMENT
// -------------------------------------------------------------
function SalesView({ t, stats, transactions, setConfirmModal, deleteTransaction }) {
  return (
    <div className="px-4 space-y-4">
      {/* Sales Header Card */}
      <div className="bg-gradient-to-r from-emerald-700 to-teal-800 text-white rounded-2xl p-5 shadow-sm flex items-center justify-between">
        <div>
          <p className="text-xs text-emerald-200 font-gujarati">આજનું કુલ રોકડ વેચાણ</p>
          <h2 className="text-3xl font-extrabold mt-1">₹{stats.todaySales.toLocaleString('en-IN')}</h2>
          <p className="text-xs text-emerald-100 mt-1 font-gujarati">તારીખ: {getTodayDateStr()}</p>
        </div>
        <button
          onClick={() => setConfirmModal({
            isOpen: true,
            type: 'sale',
            amount: '',
            customerId: '',
            customerName: '',
            note: '',
            category: 'રોકડ',
            isVoiceTriggered: false
          })}
          className="bg-white text-emerald-800 font-bold px-4 py-2.5 rounded-xl shadow text-sm hover:bg-emerald-50 active:scale-95 transition flex items-center space-x-1.5"
        >
          <i className="fa-solid fa-plus"></i>
          <span className="font-gujarati">+ નવું વેચાણ</span>
        </button>
      </div>

      {/* Sales List */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200/80 p-4">
        <h3 className="font-bold text-slate-800 text-sm font-gujarati mb-3">વેચાણનો ઇતિહાસ (Sales History)</h3>
        <div className="divide-y divide-slate-100">
          {transactions.map(tx => (
            <TransactionItem
              key={tx.id}
              tx={tx}
              t={t}
              onDelete={() => deleteTransaction(tx.id)}
            />
          ))}
          {transactions.length === 0 && (
            <p className="text-center py-8 text-slate-400 text-xs font-gujarati">હજી સુધી કોઈ વેચાણ નોંધાયું નથી.</p>
          )}
        </div>
      </div>
    </div>
  );
}

// -------------------------------------------------------------
// VIEW 3: CUSTOMER UDHAR MANAGEMENT (KHATABOOK)
// -------------------------------------------------------------
function UdharView({
  t,
  stats,
  customers,
  transactions,
  getCustomerBalance,
  setConfirmModal,
  setCustomerModal,
  viewCustomerDetails,
  setViewCustomerDetails,
  deleteTransaction
}) {
  const [filterQuery, setFilterQuery] = useState('');

  const filteredCustomers = customers.filter(c => 
    c.name.toLowerCase().includes(filterQuery.toLowerCase()) ||
    (c.phone && c.phone.includes(filterQuery))
  );

  // If a single customer is selected, show their dedicated ledger view
  if (viewCustomerDetails) {
    const cust = viewCustomerDetails;
    const balance = getCustomerBalance(cust.id);
    const custTx = transactions.filter(t => t.customerId === cust.id);

    return (
      <div className="px-4 space-y-4">
        {/* Back Button */}
        <button
          onClick={() => setViewCustomerDetails(null)}
          className="inline-flex items-center space-x-2 text-sm text-emerald-700 font-bold font-gujarati hover:underline"
        >
          <i className="fa-solid fa-arrow-left"></i>
          <span>ગ્રાહકોની યાદી પર પાછા જાઓ</span>
        </button>

        {/* Customer Profile Card */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4">
          <div className="flex items-start justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center text-xl font-bold font-gujarati">
                {cust.name.charAt(0)}
              </div>
              <div>
                <div className="flex items-center space-x-2">
                  <h3 className="font-bold text-lg text-slate-900 font-gujarati">{cust.name}</h3>
                  {cust.isDemo && (
                    <span className="bg-amber-100 text-amber-800 text-[10px] px-1.5 py-0.5 rounded font-medium">
                      {t.demoBadge}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500">{cust.phone || 'મોબાઇલ નંબર નથી'} • {cust.address || 'સરનામું નથી'}</p>
              </div>
            </div>

            {/* Remaining Balance Indicator */}
            <div className="text-right">
              <p className="text-xs text-slate-500 font-gujarati">બાકી રકમ</p>
              <p className={`text-xl font-extrabold ${balance > 0 ? 'text-red-600' : 'text-emerald-600'}`}>
                ₹{balance.toLocaleString('en-IN')}
              </p>
              <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${balance > 0 ? 'bg-red-50 text-red-600' : 'bg-emerald-50 text-emerald-600'}`}>
                {balance > 0 ? 'લેવાના બાકી' : 'ચુકતે / જમા'}
              </span>
            </div>
          </div>

          {/* Quick Action Buttons for this customer */}
          <div className="grid grid-cols-2 gap-3 mt-4 pt-3 border-t border-slate-100">
            <button
              onClick={() => setConfirmModal({
                isOpen: true,
                type: 'credit',
                amount: '',
                customerId: cust.id,
                customerName: cust.name,
                note: '',
                category: 'ઉધાર',
                isVoiceTriggered: false
              })}
              className="bg-red-50 hover:bg-red-100 text-red-700 font-bold py-2.5 px-3 rounded-xl border border-red-200 text-xs flex items-center justify-center space-x-1.5 transition active:scale-95 font-gujarati"
            >
              <i className="fa-solid fa-minus"></i>
              <span>+ ઉધાર આપ્યું (Credit)</span>
            </button>

            <button
              onClick={() => setConfirmModal({
                isOpen: true,
                type: 'payment',
                amount: '',
                customerId: cust.id,
                customerName: cust.name,
                note: '',
                category: 'જમા',
                isVoiceTriggered: false
              })}
              className="bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold py-2.5 px-3 rounded-xl border border-emerald-200 text-xs flex items-center justify-center space-x-1.5 transition active:scale-95 font-gujarati"
            >
              <i className="fa-solid fa-plus"></i>
              <span>+ જમા મળ્યા (Payment)</span>
            </button>
          </div>
        </div>

        {/* Customer Ledger History */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4">
          <h4 className="font-bold text-slate-800 text-sm font-gujarati mb-3">ખાતાવહી ઇતિહાસ (Ledger Entries)</h4>
          <div className="divide-y divide-slate-100">
            {custTx.map(tx => (
              <TransactionItem
                key={tx.id}
                tx={tx}
                t={t}
                onDelete={() => deleteTransaction(tx.id)}
              />
            ))}
            {custTx.length === 0 && (
              <p className="text-center py-6 text-slate-400 text-xs font-gujarati">આ ગ્રાહકનો કોઈ વ્યવહાર મળ્યો નથી.</p>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Full Customer List
  return (
    <div className="px-4 space-y-4">
      {/* Header Stat & Add Customer */}
      <div className="bg-gradient-to-r from-red-600 to-rose-700 text-white rounded-2xl p-5 shadow-sm flex items-center justify-between">
        <div>
          <p className="text-xs text-red-100 font-gujarati">{t.quickStats.totalUdhar}</p>
          <h2 className="text-3xl font-extrabold mt-1">₹{stats.totalUdharPending.toLocaleString('en-IN')}</h2>
          <p className="text-xs text-red-200 mt-1 font-gujarati">{customers.length} ગ્રાહકોના ખાતા</p>
        </div>
        <button
          onClick={() => setCustomerModal({ isOpen: true, name: '', phone: '', address: '' })}
          className="bg-white text-red-700 font-bold px-3.5 py-2 rounded-xl shadow text-xs hover:bg-red-50 active:scale-95 transition flex items-center space-x-1 font-gujarati"
        >
          <i className="fa-solid fa-user-plus"></i>
          <span>+ નવો ગ્રાહક</span>
        </button>
      </div>

      {/* Search Input */}
      <div className="relative">
        <input
          type="text"
          value={filterQuery}
          onChange={(e) => setFilterQuery(e.target.value)}
          placeholder={t.searchPlaceholder}
          className="w-full bg-white border border-slate-200 rounded-xl py-2.5 pl-10 pr-4 text-sm font-gujarati focus:outline-none focus:ring-2 focus:ring-emerald-500 shadow-sm"
        />
        <i className="fa-solid fa-magnifying-glass absolute left-3.5 top-3.5 text-slate-400 text-sm"></i>
      </div>

      {/* Customer Card List */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-bold text-slate-800 text-sm font-gujarati">ગ્રાહક ખાતાવહી (Customer Accounts)</h3>
          <span className="text-xs text-slate-500 font-gujarati">વિગત જોવા ક્લિક કરો</span>
        </div>

        <div className="divide-y divide-slate-100">
          {filteredCustomers.map(cust => {
            const bal = getCustomerBalance(cust.id);
            return (
              <div
                key={cust.id}
                onClick={() => setViewCustomerDetails(cust)}
                className="py-3 flex items-center justify-between hover:bg-slate-50 rounded-xl px-2 cursor-pointer transition active:scale-[0.99]"
              >
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 rounded-full bg-slate-100 text-slate-700 font-bold flex items-center justify-center font-gujarati text-base border border-slate-200">
                    {cust.name.charAt(0)}
                  </div>
                  <div>
                    <div className="flex items-center space-x-2">
                      <h4 className="font-bold text-slate-900 text-sm font-gujarati">{cust.name}</h4>
                      {cust.isDemo && (
                        <span className="bg-amber-100 text-amber-800 text-[9px] px-1.5 py-0.2 rounded font-medium">
                          ડેમો
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-400 font-gujarati">{cust.phone || 'ફોન નથી'}</p>
                  </div>
                </div>

                <div className="text-right">
                  <p className={`font-bold text-sm ${bal > 0 ? 'text-red-600' : 'text-emerald-600'}`}>
                    ₹{bal.toLocaleString('en-IN')}
                  </p>
                  <span className="text-[10px] text-slate-400 font-gujarati">
                    {bal > 0 ? 'બાકી ઉધાર' : 'જમા'} →
                  </span>
                </div>
              </div>
            );
          })}
          {filteredCustomers.length === 0 && (
            <p className="text-center py-6 text-slate-400 text-xs font-gujarati">કોઈ ગ્રાહક મળ્યા નથી.</p>
          )}
        </div>
      </div>
    </div>
  );
}

// -------------------------------------------------------------
// VIEW 4: KHARCH (EXPENSE) MANAGEMENT
// -------------------------------------------------------------
function KharchView({ t, stats, transactions, setConfirmModal, deleteTransaction }) {
  return (
    <div className="px-4 space-y-4">
      {/* Expense Header Card */}
      <div className="bg-gradient-to-r from-amber-600 to-orange-600 text-white rounded-2xl p-5 shadow-sm flex items-center justify-between">
        <div>
          <p className="text-xs text-amber-100 font-gujarati">આજનો કુલ દુકાન ખર્ચ</p>
          <h2 className="text-3xl font-extrabold mt-1">₹{stats.todayExpense.toLocaleString('en-IN')}</h2>
          <p className="text-xs text-amber-200 mt-1 font-gujarati">તારીખ: {getTodayDateStr()}</p>
        </div>
        <button
          onClick={() => setConfirmModal({
            isOpen: true,
            type: 'expense',
            amount: '',
            customerId: '',
            customerName: '',
            note: '',
            category: 'ચા-નાસ્તો',
            isVoiceTriggered: false
          })}
          className="bg-white text-amber-700 font-bold px-3.5 py-2 rounded-xl shadow text-xs hover:bg-amber-50 active:scale-95 transition flex items-center space-x-1 font-gujarati"
        >
          <i className="fa-solid fa-plus"></i>
          <span>+ નવો ખર્ચ</span>
        </button>
      </div>

      {/* Expense List */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4">
        <h3 className="font-bold text-slate-800 text-sm font-gujarati mb-3">ખર્ચનો હિસાબ (Daily Expenses)</h3>
        <div className="divide-y divide-slate-100">
          {transactions.map(tx => (
            <TransactionItem
              key={tx.id}
              tx={tx}
              t={t}
              onDelete={() => deleteTransaction(tx.id)}
            />
          ))}
          {transactions.length === 0 && (
            <p className="text-center py-8 text-slate-400 text-xs font-gujarati">કોઈ ખર્ચ નોંધાયેલ નથી.</p>
          )}
        </div>
      </div>
    </div>
  );
}

// -------------------------------------------------------------
// VIEW 5: ALL TRANSACTIONS WITH SEARCH & FILTER
// -------------------------------------------------------------
function TransactionsView({ t, transactions, searchQuery, setSearchQuery, deleteTransaction }) {
  const [filterType, setFilterType] = useState('all');

  const filtered = transactions.filter(tx => {
    const matchesQuery = 
      (tx.customerName && tx.customerName.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (tx.note && tx.note.toLowerCase().includes(searchQuery.toLowerCase())) ||
      String(tx.amount).includes(searchQuery);

    const matchesType = filterType === 'all' || tx.type === filterType;
    return matchesQuery && matchesType;
  });

  return (
    <div className="px-4 space-y-4">
      {/* Search & Filter Bar */}
      <div className="space-y-2">
        <div className="relative">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t.searchPlaceholder}
            className="w-full bg-white border border-slate-200 rounded-xl py-2.5 pl-10 pr-4 text-sm font-gujarati focus:outline-none focus:ring-2 focus:ring-emerald-500 shadow-sm"
          />
          <i className="fa-solid fa-magnifying-glass absolute left-3.5 top-3.5 text-slate-400 text-sm"></i>
        </div>

        {/* Filter Pills */}
        <div className="flex space-x-1.5 overflow-x-auto pb-1 custom-scrollbar text-xs">
          {[
            { id: 'all', label: 'બધા' },
            { id: 'sale', label: 'વેચાણ' },
            { id: 'credit', label: 'ઉધાર' },
            { id: 'payment', label: 'જમા' },
            { id: 'expense', label: 'ખર્ચ' }
          ].map(f => (
            <button
              key={f.id}
              onClick={() => setFilterType(f.id)}
              className={`px-3 py-1.5 rounded-lg font-bold font-gujarati whitespace-nowrap transition ${
                filterType === f.id
                  ? 'bg-emerald-700 text-white shadow-sm'
                  : 'bg-white text-slate-600 border border-slate-200'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Transactions List */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-bold text-slate-800 text-sm font-gujarati">બધા વ્યવહારો ({filtered.length})</h3>
          <span className="text-[11px] text-slate-400 font-gujarati">તારીખ પ્રમાણે</span>
        </div>

        <div className="divide-y divide-slate-100">
          {filtered.map(tx => (
            <TransactionItem
              key={tx.id}
              tx={tx}
              t={t}
              onDelete={() => deleteTransaction(tx.id)}
            />
          ))}
          {filtered.length === 0 && (
            <p className="text-center py-10 text-slate-400 text-xs font-gujarati">કોઈ મેળ ખાતો વ્યવહાર મળ્યો નથી.</p>
          )}
        </div>
      </div>
    </div>
  );
}

// -------------------------------------------------------------
// VIEW 6: REPORTS & STATS
// -------------------------------------------------------------
function ReportsView({ t, stats, transactions, customers, getCustomerBalance, calculateDailySummary, speakAssistant }) {
  return (
    <div className="px-4 space-y-4">
      {/* Daily Summary Audio Announcement card */}
      <div className="bg-gradient-to-br from-emerald-800 to-teal-900 text-white rounded-2xl p-5 shadow-sm">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-bold text-base font-gujarati">શેઠજીનો સંપૂર્ણ અહેવાલ</h3>
            <p className="text-xs text-emerald-200 font-gujarati mt-0.5">આજના વ્યવહારોનો સંક્ષિપ્ત રિપોર્ટ</p>
          </div>
          <button
            onClick={() => {
              const summary = calculateDailySummary();
              const speechText = t.voiceResponses.dailySummary(
                summary.todaySales,
                summary.todayExpense,
                summary.todayUdharGiven,
                summary.todayJamaReceived,
                summary.totalUdharPending
              );
              speakAssistant(speechText);
            }}
            className="bg-emerald-500 hover:bg-emerald-400 text-white font-bold px-3 py-1.5 rounded-xl text-xs shadow flex items-center space-x-1.5 active:scale-95 transition"
          >
            <i className="fa-solid fa-volume-high"></i>
            <span className="font-gujarati">અવાજમાં સાંભળો</span>
          </button>
        </div>

        {/* Detailed Breakdown Grid */}
        <div className="grid grid-cols-2 gap-3 mt-4 pt-3 border-t border-emerald-700/60 text-xs">
          <div className="bg-emerald-950/40 p-2.5 rounded-xl">
            <span className="text-emerald-300 font-gujarati">આજનું રોકડ વેચાણ</span>
            <p className="text-base font-bold text-white mt-0.5">₹{stats.todaySales.toLocaleString('en-IN')}</p>
          </div>
          <div className="bg-emerald-950/40 p-2.5 rounded-xl">
            <span className="text-emerald-300 font-gujarati">આજનો ખર્ચ</span>
            <p className="text-base font-bold text-amber-300 mt-0.5">₹{stats.todayExpense.toLocaleString('en-IN')}</p>
          </div>
          <div className="bg-emerald-950/40 p-2.5 rounded-xl">
            <span className="text-emerald-300 font-gujarati">આજે આપેલ ઉધાર</span>
            <p className="text-base font-bold text-red-300 mt-0.5">₹{stats.todayUdharGiven.toLocaleString('en-IN')}</p>
          </div>
          <div className="bg-emerald-950/40 p-2.5 rounded-xl">
            <span className="text-emerald-300 font-gujarati">આજે આવેલ જમા</span>
            <p className="text-base font-bold text-emerald-300 mt-0.5">₹{stats.todayJamaReceived.toLocaleString('en-IN')}</p>
          </div>
        </div>
      </div>

      {/* Outstanding Credit Summary by Customer */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4">
        <h4 className="font-bold text-slate-800 text-sm font-gujarati mb-3">સૌથી વધુ બાકી ઉધાર (Top Pending Dues)</h4>
        <div className="divide-y divide-slate-100">
          {customers
            .map(c => ({ ...c, bal: getCustomerBalance(c.id) }))
            .sort((a, b) => b.bal - a.bal)
            .map(c => (
              <div key={c.id} className="py-2.5 flex items-center justify-between">
                <div>
                  <p className="font-bold text-sm text-slate-800 font-gujarati">{c.name}</p>
                  <p className="text-[11px] text-slate-400">{c.phone || 'મોબાઇલ નથી'}</p>
                </div>
                <div className="text-right">
                  <p className={`font-bold text-sm ${c.bal > 0 ? 'text-red-600' : 'text-emerald-600'}`}>
                    ₹{c.bal.toLocaleString('en-IN')}
                  </p>
                  <span className="text-[10px] text-slate-400 font-gujarati">{c.bal > 0 ? 'લેવાના બાકી' : 'ચુકતે'}</span>
                </div>
              </div>
            ))}
        </div>
      </div>
    </div>
  );
}

// -------------------------------------------------------------
// HELPER COMPONENT: TRANSACTION ITEM ROW
// -------------------------------------------------------------
function TransactionItem({ tx, t, onDelete }) {
  const isUdhar = tx.type === 'credit';
  const isPayment = tx.type === 'payment';
  const isExpense = tx.type === 'expense';
  const isSale = tx.type === 'sale';

  const typeColor = isUdhar 
    ? 'text-red-600 bg-red-50' 
    : (isPayment ? 'text-emerald-600 bg-emerald-50' : (isExpense ? 'text-amber-600 bg-amber-50' : 'text-blue-600 bg-blue-50'));

  const typeIcon = isUdhar 
    ? 'fa-hand-holding-dollar' 
    : (isPayment ? 'fa-circle-check' : (isExpense ? 'fa-arrow-down-long' : 'fa-arrow-up-long'));

  const typeLabel = isUdhar 
    ? t.types.credit 
    : (isPayment ? t.types.payment : (isExpense ? t.types.expense : t.types.sale));

  return (
    <div className="py-3 flex items-center justify-between group">
      <div className="flex items-center space-x-3 min-w-0">
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-base shrink-0 ${typeColor}`}>
          <i className={`fa-solid ${typeIcon}`}></i>
        </div>
        <div className="min-w-0">
          <div className="flex items-center space-x-1.5">
            <p className="font-bold text-sm text-slate-900 font-gujarati truncate">{tx.customerName}</p>
            {tx.isDemo && (
              <span className="text-[9px] bg-amber-100 text-amber-800 px-1 rounded font-medium shrink-0">ડેમો</span>
            )}
          </div>
          <p className="text-[11px] text-slate-400 truncate font-gujarati">
            {tx.date} • {tx.time || ''} {tx.note ? `• ${tx.note}` : ''}
          </p>
        </div>
      </div>

      <div className="flex items-center space-x-3 shrink-0">
        <div className="text-right">
          <p className={`font-extrabold text-sm ${isUdhar || isExpense ? 'text-red-600' : 'text-emerald-700'}`}>
            {isUdhar || isExpense ? '-' : '+'}₹{Number(tx.amount).toLocaleString('en-IN')}
          </p>
          <span className="text-[10px] text-slate-400 font-gujarati block">{typeLabel}</span>
        </div>
        <button
          onClick={onDelete}
          title="કાઢી નાખો"
          className="w-7 h-7 rounded-lg text-slate-300 hover:text-red-500 hover:bg-red-50 flex items-center justify-center text-xs transition"
        >
          <i className="fa-solid fa-trash-can"></i>
        </button>
      </div>
    </div>
  );
}

// -------------------------------------------------------------
// MODAL: TRANSACTION CONFIRMATION
// -------------------------------------------------------------
function ConfirmationModal({ t, modalData, customers, onClose, onConfirm, setModalData }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fade-in">
      <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
        {/* Header */}
        <div className="bg-emerald-800 text-white p-4 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <span className="text-xl">⚠️</span>
            <h3 className="font-bold text-base font-gujarati">{t.modals.confirmTransactionTitle}</h3>
          </div>
          <button onClick={onClose} className="text-white/80 hover:text-white text-lg">
            <i className="fa-solid fa-xmark"></i>
          </button>
        </div>

        {/* Content & Verification */}
        <div className="p-5 space-y-4">
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 flex items-start space-x-2 text-amber-800 text-xs font-gujarati">
            <i className="fa-solid fa-circle-exclamation text-amber-600 mt-0.5 text-sm"></i>
            <div>
              <p className="font-bold">{t.modals.confirmAsk}</p>
              <p className="text-amber-700 mt-0.5">શેઠજી, ચકાસી લો જેથી હિસાબમાં ભૂલ ના થાય.</p>
            </div>
          </div>

          {/* Form Fields */}
          <div className="space-y-3">
            {/* Type selector */}
            <div>
              <label className="text-xs font-bold text-slate-600 font-gujarati block mb-1">{t.modals.type}</label>
              <select
                value={modalData.type}
                onChange={(e) => setModalData(prev => ({ ...prev, type: e.target.value }))}
                className="w-full border border-slate-300 rounded-xl p-2.5 text-sm font-gujarati focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              >
                <option value="sale">{t.types.sale}</option>
                <option value="credit">{t.types.credit}</option>
                <option value="payment">{t.types.payment}</option>
                <option value="expense">{t.types.expense}</option>
              </select>
            </div>

            {/* Customer Name (for Udhar & Payment) */}
            {(modalData.type === 'credit' || modalData.type === 'payment') && (
              <div>
                <label className="text-xs font-bold text-slate-600 font-gujarati block mb-1">{t.modals.customerName}</label>
                <input
                  type="text"
                  list="customer-suggestions"
                  value={modalData.customerName}
                  onChange={(e) => {
                    const val = e.target.value;
                    const match = customers.find(c => c.name.toLowerCase() === val.toLowerCase());
                    setModalData(prev => ({
                      ...prev,
                      customerName: val,
                      customerId: match ? match.id : ''
                    }));
                  }}
                  placeholder="ગ્રાહકનું નામ દાખલ કરો"
                  className="w-full border border-slate-300 rounded-xl p-2.5 text-sm font-gujarati focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
                <datalist id="customer-suggestions">
                  {customers.map(c => (
                    <option key={c.id} value={c.name} />
                  ))}
                </datalist>
              </div>
            )}

            {/* Amount */}
            <div>
              <label className="text-xs font-bold text-slate-600 font-gujarati block mb-1">{t.modals.amount}</label>
              <div className="relative">
                <span className="absolute left-3.5 top-2.5 text-slate-400 font-bold">₹</span>
                <input
                  type="number"
                  value={modalData.amount}
                  onChange={(e) => setModalData(prev => ({ ...prev, amount: e.target.value }))}
                  placeholder="0"
                  className="w-full border border-slate-300 rounded-xl p-2.5 pl-8 text-base font-bold text-slate-900 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            {/* Note */}
            <div>
              <label className="text-xs font-bold text-slate-600 font-gujarati block mb-1">{t.modals.note}</label>
              <input
                type="text"
                value={modalData.note}
                onChange={(e) => setModalData(prev => ({ ...prev, note: e.target.value }))}
                placeholder="સામાનની વિગત (દા.ત. તેલ, ખાંડ)"
                className="w-full border border-slate-300 rounded-xl p-2.5 text-sm font-gujarati focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="bg-slate-50 p-4 border-t border-slate-200 flex space-x-3">
          <button
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-bold font-gujarati text-sm hover:bg-slate-100 transition"
          >
            {t.modals.cancelBtn}
          </button>
          <button
            onClick={onConfirm}
            className="flex-1 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold font-gujarati text-sm shadow transition"
          >
            {t.modals.confirmBtn}
          </button>
        </div>
      </div>
    </div>
  );
}

// -------------------------------------------------------------
// MODAL: ADD NEW CUSTOMER
// -------------------------------------------------------------
function AddCustomerModal({ t, data, setData, onSave, onClose }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fade-in">
      <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
        <div className="bg-emerald-800 text-white p-4 flex items-center justify-between">
          <h3 className="font-bold text-base font-gujarati">{t.modals.addCustomer}</h3>
          <button onClick={onClose} className="text-white/80 hover:text-white text-lg">
            <i className="fa-solid fa-xmark"></i>
          </button>
        </div>

        <div className="p-5 space-y-3">
          <div>
            <label className="text-xs font-bold text-slate-600 font-gujarati block mb-1">{t.modals.customerName} *</label>
            <input
              type="text"
              value={data.name}
              onChange={(e) => setData(prev => ({ ...prev, name: e.target.value }))}
              placeholder="ગ્રાહકનું પૂરું નામ"
              className="w-full border border-slate-300 rounded-xl p-2.5 text-sm font-gujarati focus:ring-2 focus:ring-emerald-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-slate-600 font-gujarati block mb-1">{t.modals.phone}</label>
            <input
              type="tel"
              value={data.phone}
              onChange={(e) => setData(prev => ({ ...prev, phone: e.target.value }))}
              placeholder="૯૮૨૫૦ ૧૨૩૪૫"
              className="w-full border border-slate-300 rounded-xl p-2.5 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-slate-600 font-gujarati block mb-1">સરનામું / સોસાયટી</label>
            <input
              type="text"
              value={data.address}
              onChange={(e) => setData(prev => ({ ...prev, address: e.target.value }))}
              placeholder="દા.ત. ગાંધી ચોક"
              className="w-full border border-slate-300 rounded-xl p-2.5 text-sm font-gujarati focus:ring-2 focus:ring-emerald-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="bg-slate-50 p-4 border-t border-slate-200 flex space-x-3">
          <button
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-bold font-gujarati text-sm hover:bg-slate-100"
          >
            {t.modals.cancelBtn}
          </button>
          <button
            onClick={onSave}
            className="flex-1 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold font-gujarati text-sm shadow"
          >
            {t.modals.saveBtn}
          </button>
        </div>
      </div>
    </div>
  );
}

// -------------------------------------------------------------
// MODAL: DAILY SUMMARY "શેઠજીનો આજનો હિસાબ"
// -------------------------------------------------------------
function DailySummaryModal({ t, summary, onClose, speakSummary }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fade-in">
      <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
        <div className="bg-gradient-to-r from-amber-600 to-orange-600 text-white p-4 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <span className="text-2xl">📻</span>
            <div>
              <h3 className="font-bold text-base font-gujarati">શેઠજીનો આજનો હિસાબ</h3>
              <p className="text-[11px] text-amber-100 font-gujarati">તારીખ: {summary.date}</p>
            </div>
          </div>
          <button onClick={onClose} className="text-white/80 hover:text-white text-lg">
            <i className="fa-solid fa-xmark"></i>
          </button>
        </div>

        <div className="p-5 space-y-3 font-gujarati">
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-center">
            <p className="text-xs text-amber-800">આજના દિવસની ચોખ્ખી રોકડ આવક (Net Cash)</p>
            <p className="text-2xl font-extrabold text-amber-900 mt-1">₹{summary.netCash.toLocaleString('en-IN')}</p>
          </div>

          <div className="space-y-2 text-sm divide-y divide-slate-100">
            <div className="flex justify-between py-1.5">
              <span className="text-slate-600">આજનું રોકડ વેચાણ:</span>
              <span className="font-bold text-emerald-700">₹{summary.todaySales.toLocaleString('en-IN')}</span>
            </div>
            <div className="flex justify-between py-1.5">
              <span className="text-slate-600">આજનો દુકાન ખર્ચ:</span>
              <span className="font-bold text-amber-700">₹{summary.todayExpense.toLocaleString('en-IN')}</span>
            </div>
            <div className="flex justify-between py-1.5">
              <span className="text-slate-600">ગ્રાહકોને આપેલ ઉધાર:</span>
              <span className="font-bold text-red-600">₹{summary.todayUdharGiven.toLocaleString('en-IN')}</span>
            </div>
            <div className="flex justify-between py-1.5">
              <span className="text-slate-600">ગ્રાહકો પાસેથી જમા મળ્યા:</span>
              <span className="font-bold text-emerald-700">₹{summary.todayJamaReceived.toLocaleString('en-IN')}</span>
            </div>
            <div className="flex justify-between py-2 border-t border-slate-200">
              <span className="text-slate-800 font-bold">કુલ ગ્રાહક બાકી ઉધાર:</span>
              <span className="font-bold text-red-600 text-base">₹{summary.totalUdharPending.toLocaleString('en-IN')}</span>
            </div>
          </div>
        </div>

        <div className="bg-slate-50 p-4 border-t border-slate-200 flex space-x-3">
          <button
            onClick={speakSummary}
            className="flex-1 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold font-gujarati text-sm shadow flex items-center justify-center space-x-2"
          >
            <i className="fa-solid fa-volume-high"></i>
            <span>ફરીથી સાંભળો</span>
          </button>
          <button
            onClick={onClose}
            className="py-2.5 px-5 rounded-xl border border-slate-300 text-slate-700 font-bold font-gujarati text-sm hover:bg-slate-100"
          >
            બંધ કરો
          </button>
        </div>
      </div>
    </div>
  );
}

// Mount the App
const rootElement = document.getElementById('root');
const root = ReactDOM.createRoot(rootElement);
root.render(<App />);
