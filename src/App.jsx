import React, { useState, useEffect, useCallback } from 'react';
import {
    Zap, Clock, Shield, TriangleAlert, Map, Brain,
    Search, Settings, Key, LayoutDashboard, ChevronRight,
    Layers, X, Save, TrendingUp, LogOut, RefreshCw, Target
} from 'lucide-react';

const LoLCoach = () => {
    // --- GESTIÓN DE CLAVES ---
    const [riotKey, setRiotKey] = useState("");
    const [geminiKey, setGeminiKey] = useState("");
    const [isLoggedIn, setIsLoggedIn] = useState(false);
    const [showSettings, setShowSettings] = useState(false);

    useEffect(() => {
        const storedRiot = localStorage.getItem('riot_api_key');
        const storedGemini = localStorage.getItem('gemini_api_key');
        if (storedRiot && storedGemini) {
            setRiotKey(storedRiot);
            setGeminiKey(storedGemini);
            setIsLoggedIn(true);
        }
    }, []);

    const handleLogin = () => {
        if (riotKey && geminiKey) {
            localStorage.setItem('riot_api_key', riotKey);
            localStorage.setItem('gemini_api_key', geminiKey);
            setIsLoggedIn(true);
        }
    };

    const handleLogout = () => {
        localStorage.removeItem('riot_api_key');
        localStorage.removeItem('gemini_api_key');
        setRiotKey("");
        setGeminiKey("");
        setIsLoggedIn(false);
    };

    const handleSaveKey = (key) => {
        setGeminiKey(key);
        localStorage.setItem('gemini_api_key', key);
    };

    // --- ESTADOS ---
    const [activeTab, setActiveTab] = useState('live');
    const [errorMessage, setErrorMessage] = useState("");

    // En Vivo
    const [gameTime, setGameTime] = useState(0);
    const [phase, setPhase] = useState('early');
    const [teamGold, setTeamGold] = useState('even');
    const [enemiesVisible, setEnemiesVisible] = useState(5);
    const [advice, setAdvice] = useState("");

    // Inputs manuales (Ahora sí conectados)
    const [role, setRole] = useState("mid");
    const [myChamp, setMyChamp] = useState("");
    const [enemyChamp, setEnemyChamp] = useState("");

    const [aiMatchupAdvice, setAiMatchupAdvice] = useState("");
    const [aiEmergencyPlan, setAiEmergencyPlan] = useState("");
    const [loadingAI, setLoadingAI] = useState(null);

    // Dashboard
    const [summonerName, setSummonerName] = useState("");
    const [matchHistory, setMatchHistory] = useState([]);
    const [selectedMatch, setSelectedMatch] = useState(null);
    const [loadingData, setLoadingData] = useState(false);
    const [aiAnalysisReport, setAiAnalysisReport] = useState("");

    // Patrones
    const [showPatternModal, setShowPatternModal] = useState(false);
    const [aiPatternReport, setAiPatternReport] = useState("");
    const [savedSnapshots, setSavedSnapshots] = useState([]);

    // Cargar Historial
    useEffect(() => {
        const history = JSON.parse(localStorage.getItem('coach_progress_history') || '[]');
        setSavedSnapshots(history);
    }, []);

    // --- LÓGICA EN VIVO ---
    // Usamos useCallback para evitar el error de dependencias
    const generateClassicAdvice = useCallback(() => {
        if (enemiesVisible < 3 && phase !== 'early') setAdvice("⚠️ ¡PELIGRO! Faltan enemigos. No entres en jungla.");
        else if (teamGold === 'ahead') setAdvice("⚔️ PRESIÓN: Tienes ventaja. Busca objetivos.");
        else setAdvice("🛡️ JUEGA SEGURO: Congela línea y espera.");
    }, [enemiesVisible, phase, teamGold]);

    useEffect(() => {
        if (gameTime < 14) setPhase('early'); else if (gameTime < 25) setPhase('mid'); else setPhase('late');
        generateClassicAdvice();
    }, [gameTime, generateClassicAdvice]);

    const adjustTime = (n) => setGameTime(prev => Math.max(0, prev + n));

    const callGeminiLive = async (prompt, type) => {
        if (!geminiKey) { setErrorMessage("Falta API Key"); return; }
        setLoadingAI(type);
        try {
            const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key=${geminiKey}`, {
                method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
            });
            const data = await res.json();
            const text = data.candidates?.[0]?.content?.parts?.[0]?.text || "Error IA";
            if (type === 'matchup') setAiMatchupAdvice(text);
            if (type === 'emergency') setAiEmergencyPlan(text);
        } catch (e) { setErrorMessage("Error de conexión con Gemini"); } finally { setLoadingAI(null); }
    };

    // --- LÓGICA DASHBOARD ---
    const fetchMatchHistory = async () => {
        if (!summonerName.includes("#")) { setErrorMessage("Formato incorrecto. Usa Nombre#TAG"); return; }
        setLoadingData(true);
        setErrorMessage("");
        setMatchHistory([]);
        setSelectedMatch(null);
        setAiPatternReport("");

        const [gameName, tagLine] = summonerName.split("#");
        try {
            const response = await fetch(`https://lol-9yu6.onrender.com/api/analyze/${gameName}/${tagLine}`, {
                headers: { 'riot-api-key': riotKey }
            });

            if (!response.ok) {
                const errData = await response.json();
                throw new Error(errData.error || "Error del servidor");
            }

            const data = await response.json();
            setMatchHistory(data);
            if (data.length > 0) setSelectedMatch(data[0]);

        } catch (err) {
            console.error(err);
            setErrorMessage(`Error: ${err.message}.`);
        } finally {
            setLoadingData(false);
        }
    };

    const analyzeSelectedMatch = async () => {
        if (!selectedMatch) return;
        setLoadingAI('report');

        // PROMPT ESTILO EDITORIAL
        const prompt = `Actúa como un Coach de LCK. Analiza esta partida de ${selectedMatch.championName}.
    
    DATOS: KDA: ${selectedMatch.kda}, Farm: ${selectedMatch.csMin}/min, Visión: ${selectedMatch.visionScore} (${selectedMatch.detectorWardsPlaced} Pinks), Muerto: ${selectedMatch.timeDead}s.
    Items: ${selectedMatch.items.join(", ")}. Runas: ${selectedMatch.runes.primary}.

    INSTRUCCIONES DE FORMATO:
    - Usa "##" para Títulos de sección.
    - Usa "**" para resaltar lo importante.
    - Sé crítico y directo.
    
    SECCIONES:
    ## 📑 INFORME: ${selectedMatch.championName.toUpperCase()}
    ## 1. 💀 Errores Críticos
    ## 2. 🛠️ Build y Runas
    ## 3. ⚔️ Mecánicas
    ## 4. 🚀 La Misión`;

        try {
            const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key=${geminiKey}`, {
                method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
            });
            const data = await res.json();
            setAiAnalysisReport(data.candidates?.[0]?.content?.parts?.[0]?.text || "Error IA");
        } catch (e) { setErrorMessage("Error Gemini"); } finally { setLoadingAI(null); }
    };

    const analyzePatterns = async () => {
        if (matchHistory.length === 0) return;
        setShowPatternModal(true);
        setLoadingAI('pattern');

        const historySummary = matchHistory.map((m, i) =>
            `G${i + 1}: ${m.championName} (${m.role}) - ${m.win ? 'WIN' : 'LOSS'} - KDA:${m.kda} - CS:${m.csMin} - Vis:${m.visionScore}`
        ).join("\n");

        const prompt = `Analiza estas 10 partidas.
      ${historySummary}
      
      Genera un PERFIL DE JUGADOR en Markdown.
      ## 🧬 ARQUETIPO DETECTADO
      ## 1. Patrones Tóxicos
      ## 2. Fortalezas
      ## 3. Plan de Ascenso`;

        try {
            const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key=${geminiKey}`, {
                method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
            });
            const data = await res.json();
            setAiPatternReport(data.candidates?.[0]?.content?.parts?.[0]?.text || "Error IA");
        } catch (e) { setErrorMessage("Error Gemini"); } finally { setLoadingAI(null); }
    };

    const saveProgressSnapshot = () => {
        if (matchHistory.length === 0) return;
        const avgKda = (matchHistory.reduce((acc, m) => acc + parseFloat(m.kda), 0) / matchHistory.length).toFixed(2);
        const avgCs = (matchHistory.reduce((acc, m) => acc + parseFloat(m.csMin), 0) / matchHistory.length).toFixed(1);
        const avgVis = (matchHistory.reduce((acc, m) => acc + m.visionScore, 0) / matchHistory.length).toFixed(1);
        const winRate = (matchHistory.filter(m => m.win).length / matchHistory.length) * 100;

        const newSnapshot = {
            id: Date.now(),
            date: new Date().toLocaleDateString(),
            avgKda, avgCs, avgVis, winRate,
            summary: aiPatternReport.substring(0, 100) + "..."
        };

        const updatedHistory = [...savedSnapshots, newSnapshot];
        setSavedSnapshots(updatedHistory);
        localStorage.setItem('coach_progress_history', JSON.stringify(updatedHistory));
        alert("✅ Progreso guardado.");
        setShowPatternModal(false);
    };

    // --- COMPONENTE MÁGICO: RENDERIZADOR DE TEXTO BONITO ---
    // Esto convierte los ** en negritas y los ## en títulos visuales
    const FormattedText = ({ text }) => {
        if (!text) return null;
        return (
            <div className="space-y-4">
                {text.split('\n').map((line, index) => {
                    // Detectar Títulos (##)
                    if (line.startsWith('##')) {
                        return <h3 key={index} className="text-xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-purple-400 mt-6 border-b border-slate-700 pb-2">{line.replace(/#/g, '')}</h3>;
                    }
                    // Detectar Listas (-)
                    if (line.trim().startsWith('- ') || line.trim().startsWith('* ')) {
                        const content = line.replace(/^[-*]\s/, '');
                        // Renderizar negritas dentro de la lista
                        const parts = content.split(/(\*\*.*?\*\*)/g);
                        return (
                            <li key={index} className="ml-4 list-disc text-slate-300">
                                {parts.map((part, i) =>
                                    part.startsWith('**') ? <strong key={i} className="text-white">{part.replace(/\*\*/g, '')}</strong> : part
                                )}
                            </li>
                        );
                    }
                    // Párrafos normales con negritas
                    const parts = line.split(/(\*\*.*?\*\*)/g);
                    return (
                        <p key={index} className="text-slate-300 leading-relaxed min-h-[10px]">
                            {parts.map((part, i) =>
                                part.startsWith('**') ? <strong key={i} className="text-blue-200">{part.replace(/\*\*/g, '')}</strong> : part
                            )}
                        </p>
                    );
                })}
            </div>
        );
    };

    // --- RENDERIZADO PRINCIPAL ---
    if (!isLoggedIn) {
        return (
            <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4 font-sans text-slate-200">
                <div className="bg-slate-900 border border-slate-700 p-8 rounded-2xl w-full max-w-md shadow-2xl">
                    <div className="flex justify-center mb-6"><div className="bg-blue-600/20 p-4 rounded-full"><Zap size={48} className="text-blue-400" /></div></div>
                    <h1 className="text-2xl font-bold text-white text-center mb-2">Bienvenido, Invocador</h1>
                    <p className="text-slate-400 text-center text-sm mb-8">Tus llaves se guardan localmente en tu navegador.</p>
                    <div className="space-y-4">
                        <div><label className="text-xs font-bold text-slate-500 uppercase">Riot API Key</label><input type="password" value={riotKey} onChange={e => setRiotKey(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded p-3 text-white mt-1" placeholder="RGAPI-..." /><a href="https://developer.riotgames.com/" target="_blank" className="text-xs text-blue-400 hover:underline">Conseguir aquí (24h)</a></div>
                        <div><label className="text-xs font-bold text-slate-500 uppercase">Gemini API Key</label><input type="password" value={geminiKey} onChange={e => setGeminiKey(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded p-3 text-white mt-1" placeholder="AIza..." /><a href="https://aistudio.google.com/app/apikey" target="_blank" className="text-xs text-blue-400 hover:underline">Conseguir aquí</a></div>
                        <button onClick={handleLogin} className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold py-3 rounded-xl transition-all mt-4">Iniciar Sesión</button>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-slate-950 text-slate-100 font-sans flex flex-col relative selection:bg-blue-500 selection:text-white">

            {/* Settings Modal */}
            {showSettings && (
                <div className="absolute inset-0 bg-slate-950/90 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
                    <div className="bg-slate-900 border border-slate-700 p-6 rounded-2xl w-full max-w-md shadow-2xl">
                        <h3 className="text-xl font-bold mb-4 flex gap-2 items-center"><Settings className="text-blue-400" /> Configuración</h3>
                        <div className="space-y-4">
                            <div><label className="text-xs font-bold text-slate-500 uppercase block mb-1">Gemini API Key</label><input type="password" value={geminiKey} onChange={(e) => handleSaveKey(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded p-2 text-white focus:border-blue-500 outline-none" /></div>
                            <button onClick={() => setShowSettings(false)} className="w-full bg-blue-600 hover:bg-blue-500 font-bold py-2 rounded transition-colors">Cerrar</button>
                        </div>
                    </div>
                </div>
            )}

            {/* MODAL PATRONES (GRANDE) */}
            {showPatternModal && (
                <div className="absolute inset-0 bg-slate-950/95 z-50 flex items-center justify-center p-4 backdrop-blur-md animate-in fade-in">
                    <div className="bg-slate-900 border border-slate-700 w-full max-w-4xl h-[85vh] rounded-3xl shadow-2xl flex flex-col relative overflow-hidden">
                        <div className="p-6 border-b border-slate-800 flex justify-between items-center bg-slate-900/50">
                            <h3 className="text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-pink-400 to-purple-400 flex items-center gap-2"><Brain className="text-pink-400" /> Análisis de Patrones</h3>
                            <button onClick={() => setShowPatternModal(false)} className="p-2 hover:bg-slate-800 rounded-full"><X size={24} /></button>
                        </div>
                        <div className="flex-1 overflow-y-auto p-8 custom-scrollbar bg-slate-900/50">
                            {loadingAI === 'pattern' ? (
                                <div className="flex flex-col items-center justify-center h-full space-y-4">
                                    <RefreshCw size={48} className="animate-spin text-pink-500" />
                                    <p className="text-slate-400 animate-pulse">Analizando tus traumas de las últimas 10 partidas...</p>
                                </div>
                            ) : (
                                <FormattedText text={aiPatternReport} />
                            )}
                        </div>
                        <div className="p-4 border-t border-slate-800 bg-slate-900/50 flex justify-between items-center">
                            <p className="text-xs text-slate-500">Guarda este análisis para comparar tu mejora futura.</p>
                            <button onClick={saveProgressSnapshot} className="bg-green-600 hover:bg-green-500 text-white px-6 py-2 rounded-lg font-bold flex items-center gap-2"><Save size={18} /> Guardar Progreso</button>
                        </div>
                    </div>
                </div>
            )}

            {/* Navbar */}
            <div className="bg-slate-900/80 backdrop-blur-md border-b border-slate-800 p-4 sticky top-0 z-20 flex justify-between items-center shadow-lg">
                <div className="flex items-center gap-3"><Zap className="text-yellow-400 fill-yellow-400" /><h1 className="font-bold text-lg">AI Macro Coach <span className="text-xs text-slate-500 ml-2 border border-slate-700 px-1 rounded">SAAS</span></h1></div>
                <div className="flex gap-2">
                    <div className="flex bg-slate-800 rounded-lg p-1 border border-slate-700">
                        <button onClick={() => setActiveTab('live')} className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all ${activeTab === 'live' ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-slate-200'}`}>En Vivo</button>
                        <button onClick={() => setActiveTab('analysis')} className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all ${activeTab === 'analysis' ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-slate-200'}`}>Dashboard</button>
                        <button onClick={() => setActiveTab('progress')} className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all ${activeTab === 'progress' ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-slate-200'}`}>Progreso 📈</button>
                    </div>
                    <button onClick={handleLogout} className="p-2 rounded-lg bg-red-900/20 border border-red-900/50 text-red-400 hover:bg-red-900/40"><LogOut size={20} /></button>
                </div>
            </div>

            {errorMessage && <div className="bg-red-500 text-white p-2 text-center text-sm font-bold animate-pulse">{errorMessage}</div>}

            <div className="flex-1 p-4 max-w-7xl mx-auto w-full overflow-hidden flex flex-col">

                {/* === TAB: EN VIVO === */}
                {activeTab === 'live' && (
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-in fade-in h-full">
                        <div className="space-y-4">
                            <div className="bg-slate-800 p-4 rounded-xl border border-slate-700">
                                <h3 className="text-slate-400 text-xs font-bold uppercase mb-2">Estado</h3>
                                <div className="flex justify-between items-center bg-slate-900 p-2 rounded mb-2"><button onClick={() => adjustTime(-5)} className="px-3 bg-slate-800 rounded">-</button><span className="text-2xl font-mono font-bold">{gameTime} min</span><button onClick={() => adjustTime(5)} className="px-3 bg-slate-800 rounded">+</button></div>
                                <div className="flex justify-between gap-2">{['behind', 'even', 'ahead'].map(s => <button key={s} onClick={() => setTeamGold(s)} className={`flex-1 py-2 rounded text-xs uppercase font-bold ${teamGold === s ? 'bg-blue-600' : 'bg-slate-900 text-slate-500'}`}>{s}</button>)}</div>
                            </div>
                            <div className="bg-slate-800 p-4 rounded-xl border border-slate-700"><h3 className="text-slate-400 text-xs font-bold uppercase mb-2">Enemigos Visibles: {enemiesVisible}</h3><input type="range" min="0" max="5" value={enemiesVisible} onChange={e => setEnemiesVisible(parseInt(e.target.value))} className="w-full" /></div>

                            {/* INPUTS DE ROL Y CAMPEÓN (Ahora funcionales) */}
                            <div className="bg-slate-800 p-4 rounded-xl border border-slate-700 space-y-3">
                                <h3 className="text-slate-400 text-xs font-bold uppercase">Datos de Matchup</h3>
                                <select value={role} onChange={e => setRole(e.target.value)} className="w-full bg-slate-900 border border-slate-600 rounded p-2 text-white"><option value="mid">Mid</option><option value="top">Top</option><option value="jgl">Jungle</option><option value="adc">ADC</option><option value="supp">Support</option></select>
                                <input type="text" placeholder="Tu Campeón (Ej: Ahri)" value={myChamp} onChange={e => setMyChamp(e.target.value)} className="w-full bg-slate-900 border border-slate-600 rounded p-2 text-white" />
                                <input type="text" placeholder="Enemigo (Ej: Zed)" value={enemyChamp} onChange={e => setEnemyChamp(e.target.value)} className="w-full bg-slate-900 border border-slate-600 rounded p-2 text-white" />
                                <button onClick={() => callGeminiLive(`Soy ${role} con ${myChamp} vs ${enemyChamp}. Dame 3 tips rápidos.`, 'matchup')} disabled={loadingAI === 'matchup'} className="w-full bg-purple-600 hover:bg-purple-500 py-2 rounded font-bold transition-colors">{loadingAI === 'matchup' ? '...' : 'Analizar Matchup'}</button>
                                {aiMatchupAdvice && <div className="text-xs text-purple-200 bg-purple-900/20 p-2 rounded border border-purple-500/30 whitespace-pre-line">{aiMatchupAdvice}</div>}
                            </div>
                        </div>
                        <div className="lg:col-span-2 space-y-4">
                            <div className="bg-gradient-to-br from-indigo-900 to-slate-900 p-6 rounded-2xl border border-indigo-500/30 flex flex-col justify-center min-h-[200px]">
                                <h2 className="text-indigo-300 text-sm font-bold uppercase tracking-wider mb-2">Instrucción Actual</h2>
                                <p className="text-3xl font-bold text-white">{advice}</p>
                                <button onClick={() => callGeminiLive(`Soy ${role} min ${gameTime}, oro ${teamGold}, enemigos ${enemiesVisible}. Plan de emergencia.`, 'emergency')} disabled={loadingAI} className="mt-4 bg-indigo-600 hover:bg-indigo-500 py-2 rounded font-bold flex items-center justify-center gap-2 transition-all">{loadingAI === 'emergency' ? <RefreshCw className="animate-spin" /> : <Brain size={18} />} Generar Plan IA</button>
                                {aiEmergencyPlan && <div className="mt-4 p-4 bg-black/30 rounded text-indigo-100 italic">"{aiEmergencyPlan}"</div>}
                            </div>
                        </div>
                    </div>
                )}

                {/* === TAB: DASHBOARD === */}
                {activeTab === 'analysis' && (
                    <div className="flex flex-col h-full gap-6 animate-in fade-in">
                        <div className="flex gap-2 bg-slate-800 p-2 rounded-xl border border-slate-700 max-w-xl mx-auto w-full">
                            <input type="text" placeholder="Nombre#TAG (Ej: Faker#KR1)" value={summonerName} onChange={e => setSummonerName(e.target.value)} className="bg-transparent flex-1 text-white px-4 outline-none" />
                            <button onClick={fetchMatchHistory} disabled={loadingData} className="bg-blue-600 px-6 py-2 rounded-lg font-bold flex items-center gap-2 hover:bg-blue-500 disabled:opacity-50">{loadingData ? <RefreshCw className="animate-spin" /> : <Search size={18} />} Buscar</button>
                        </div>
                        {matchHistory.length > 0 ? (
                            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-full min-h-0">
                                <div className="lg:col-span-4 flex flex-col gap-3 overflow-hidden">
                                    <button onClick={analyzePatterns} disabled={loadingAI === 'pattern'} className="bg-gradient-to-r from-purple-600 to-pink-600 p-4 rounded-xl font-bold text-white shadow-lg flex items-center justify-center gap-2 hover:opacity-90 transition-all transform hover:scale-[1.02]">{loadingAI === 'pattern' ? <RefreshCw className="animate-spin" /> : <Layers size={20} />} Analizar Patrones (10 Games)</button>
                                    <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar flex flex-col gap-2">
                                        {matchHistory.map((match) => (
                                            <div key={match.id} onClick={() => { setSelectedMatch(match); setAiAnalysisReport(""); }} className={`p-3 rounded-xl border cursor-pointer transition-all hover:scale-[1.02] ${selectedMatch?.id === match.id ? 'bg-slate-800 border-blue-500 shadow-lg shadow-blue-500/10' : 'bg-slate-900 border-slate-800 hover:bg-slate-800'}`}>
                                                <div className="flex justify-between items-center mb-1"><span className={`text-[10px] font-bold px-2 py-0.5 rounded ${match.win ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'}`}>{match.win ? "VICTORIA" : "DERROTA"}</span><span className="text-[10px] text-slate-500">{match.gameMode}</span></div>
                                                <div className="flex items-center gap-3"><div className="w-8 h-8 rounded-full bg-slate-700 flex items-center justify-center font-bold text-slate-300 border border-slate-600 text-xs">{match.championName.substring(0, 2)}</div><div><div className="font-bold text-white text-sm">{match.championName}</div><div className="text-[10px] text-slate-400">{match.kda} KDA • {match.csMin} CS/m</div></div><ChevronRight className={`ml-auto w-4 h-4 transition-transform ${selectedMatch?.id === match.id ? 'text-blue-500 translate-x-1' : 'text-slate-600'}`} /></div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                                <div className="lg:col-span-8 bg-slate-800 rounded-3xl border border-slate-700 p-6 shadow-2xl relative overflow-hidden flex flex-col">
                                    {selectedMatch ? (
                                        <>
                                            <div className="flex justify-between items-start mb-6"><div><h2 className="text-3xl font-black text-white mb-1">{selectedMatch.championName}</h2><div className="flex gap-4 text-slate-400 text-xs font-mono"><span>⏱ {selectedMatch.gameDuration} min</span><span className="uppercase text-blue-400 font-bold">{selectedMatch.role}</span></div></div><div className="text-right"><div className="text-4xl font-mono font-bold text-white">{selectedMatch.kda}</div><div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mt-1">KDA RATIO</div></div></div>
                                            <div className="grid grid-cols-4 gap-2 mb-6">
                                                <div className="bg-slate-900/50 p-3 rounded-xl border border-slate-700/50"><div className="text-[10px] text-slate-500 uppercase font-bold">K / D / A</div><div className="text-lg font-bold">{selectedMatch.kills}/{selectedMatch.deaths}/{selectedMatch.assists}</div></div>
                                                <div className="bg-slate-900/50 p-3 rounded-xl border border-slate-700/50"><div className="text-[10px] text-slate-500 uppercase font-bold">Farm</div><div className="text-lg font-bold">{selectedMatch.cs} <span className="text-xs font-normal text-slate-500">({selectedMatch.csMin}/m)</span></div></div>
                                                <div className="bg-slate-900/50 p-3 rounded-xl border border-slate-700/50"><div className="text-[10px] text-slate-500 uppercase font-bold">Pinks / Wards</div><div className="text-lg font-bold text-yellow-400">{selectedMatch.detectorWardsPlaced} <span className="text-slate-500 text-xs">/ {selectedMatch.wardsPlaced}</span></div></div>
                                                <div className="bg-slate-900/50 p-3 rounded-xl border border-slate-700/50"><div className="text-[10px] text-slate-500 uppercase font-bold">T. Muerto</div><div className="text-lg font-bold text-red-400">{selectedMatch.timeDead}s</div></div>
                                            </div>
                                            <div className="flex-1 bg-gradient-to-br from-indigo-900/20 to-purple-900/20 rounded-2xl border border-indigo-500/20 p-6 relative flex flex-col">
                                                <h3 className="text-indigo-300 font-bold mb-4 flex gap-2 items-center text-sm"><Brain size={16} /> Análisis Profundo Gemini</h3>
                                                {aiAnalysisReport ? (
                                                    <div className="flex-1 overflow-y-auto custom-scrollbar pr-2">
                                                        <FormattedText text={aiAnalysisReport} />
                                                    </div>
                                                ) : (
                                                    <div className="flex-1 flex flex-col items-center justify-center gap-4 opacity-50"><Target size={40} /><p className="text-xs">Selecciona para análisis profundo</p></div>
                                                )}
                                                {!aiAnalysisReport && (<button onClick={analyzeSelectedMatch} disabled={loadingAI} className="mt-4 w-full bg-indigo-600 hover:bg-indigo-500 py-3 rounded-xl font-bold shadow-lg shadow-indigo-500/20 transition-all flex justify-center gap-2">{loadingAI === 'report' ? <RefreshCw className="animate-spin" /> : <Zap />} Analizar (Rol, Build y Macro)</button>)}
                                            </div>
                                        </>
                                    ) : (
                                        <div className="flex-1 flex flex-col items-center justify-center text-slate-600 gap-4"><LayoutDashboard size={64} /><p className="text-lg">Selecciona una partida de la izquierda</p></div>
                                    )}
                                </div>
                            </div>
                        ) : (
                            <div className="flex-1 flex flex-col items-center justify-center text-slate-700 gap-4"><Search size={48} className="opacity-20" /><p>Busca un invocador para ver su historial y patrones</p></div>
                        )}
                    </div>
                )}

                {/* === PROGRESO === */}
                {activeTab === 'progress' && (
                    <div className="flex flex-col h-full animate-in fade-in space-y-6">
                        <div className="bg-slate-900 p-6 rounded-2xl border border-slate-800">
                            <h2 className="text-2xl font-bold text-white mb-2 flex items-center gap-2"><TrendingUp className="text-green-400" /> Tu Evolución</h2>
                            <p className="text-slate-400 text-sm">Aquí se comparan los análisis de 10 partidas que has guardado.</p>
                        </div>
                        {savedSnapshots.length < 2 ? (
                            <div className="flex-1 flex flex-col items-center justify-center text-slate-600 gap-4"><History size={64} /><p className="text-lg">Necesitas guardar al menos 2 análisis de patrones.</p></div>
                        ) : (
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                                <div className="bg-slate-800 p-6 rounded-2xl border border-slate-700">
                                    <h3 className="text-lg font-bold text-slate-300 mb-6">Evolución de KDA</h3>
                                    <div className="h-64 flex items-end gap-4 border-b border-slate-600 pb-2 px-4">
                                        {savedSnapshots.map((snap) => (
                                            <div key={snap.id} className="flex-1 flex flex-col items-center gap-2 group"><div className="relative w-full flex justify-center"><div style={{ height: `${Math.min(snap.avgKda * 20, 200)}px` }} className="w-8 bg-blue-500 rounded-t-lg transition-all group-hover:bg-blue-400 relative"><span className="absolute -top-6 left-1/2 -translate-x-1/2 text-xs font-bold text-blue-300">{snap.avgKda}</span></div></div><span className="text-[10px] text-slate-500">{snap.date}</span></div>
                                        ))}
                                    </div>
                                </div>
                                <div className="bg-slate-800 p-6 rounded-2xl border border-slate-700">
                                    <h3 className="text-lg font-bold text-slate-300 mb-6">Evolución de Farm (CS/min)</h3>
                                    <div className="h-64 flex items-end gap-4 border-b border-slate-600 pb-2 px-4">
                                        {savedSnapshots.map((snap) => (
                                            <div key={snap.id} className="flex-1 flex flex-col items-center gap-2 group"><div className="relative w-full flex justify-center"><div style={{ height: `${Math.min(snap.avgCs * 20, 200)}px` }} className="w-8 bg-green-500 rounded-t-lg transition-all group-hover:bg-green-400 relative"><span className="absolute -top-6 left-1/2 -translate-x-1/2 text-xs font-bold text-green-300">{snap.avgCs}</span></div></div><span className="text-[10px] text-slate-500">{snap.date}</span></div>
                                        ))}
                                    </div>
                                </div>
                                <div className="lg:col-span-2 bg-slate-800 p-6 rounded-2xl border border-slate-700">
                                    <h3 className="text-lg font-bold text-slate-300 mb-4">Bitácora de Veredictos</h3>
                                    <div className="space-y-4">
                                        {savedSnapshots.map((snap) => (
                                            <div key={snap.id} className="p-4 bg-slate-900 rounded-xl border border-slate-800"><div className="flex justify-between mb-2"><span className="font-bold text-white">{snap.date}</span><span className="text-xs text-slate-500">Winrate: {snap.winRate.toFixed(0)}%</span></div><p className="text-sm text-slate-400 italic">"{snap.summary}"</p></div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                )}

            </div>
        </div>
    );
};

export default LoLCoach;