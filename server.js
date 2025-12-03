import express from 'express';
import cors from 'cors';
import axios from 'axios';

const app = express();
app.use(cors());
app.use(express.json());

// CONFIGURACIÓN
const REGION_ROUTING = "americas"; 

// Mapas de ayuda (Igual que antes)
const SPELL_MAP = {
    4: "Flash", 12: "Teleport", 14: "Ignite", 11: "Smite", 
    7: "Heal", 6: "Ghost", 21: "Barrier", 3: "Exhaust", 1: "Cleanse"
};

const RUNE_STYLES = {
    8000: "Precision", 8100: "Domination", 8200: "Sorcery", 8300: "Inspiration", 8400: "Resolve"
};

// Middleware para verificar que la petición trae la Key
const requireRiotKey = (req, res, next) => {
    const riotKey = req.headers['riot-api-key']; // Leemos el "header" que envía la app
    if (!riotKey) {
        return res.status(401).json({ error: "Falta la Riot API Key en la cabecera." });
    }
    req.riotKey = riotKey; // Guardamos la clave para usarla abajo
    next();
};

app.get('/api/analyze/:gameName/:tagLine', requireRiotKey, async (req, res) => {
    const { gameName, tagLine } = req.params;
    const RIOT_API_KEY = req.riotKey; // Usamos la clave que mandó el usuario

    console.log(`\n🔍 Análisis solicitado por usuario para: ${gameName}#${tagLine}`);

    try {
        // 1. Obtener PUUID
        const accountUrl = `https://${REGION_ROUTING}.api.riotgames.com/riot/account/v1/accounts/by-riot-id/${gameName}/${tagLine}?api_key=${RIOT_API_KEY}`;
        const accountResp = await axios.get(accountUrl);
        const puuid = accountResp.data.puuid;

        // 2. Obtener 10 partidas
        const matchesUrl = `https://${REGION_ROUTING}.api.riotgames.com/lol/match/v5/matches/by-puuid/${puuid}/ids?start=0&count=10&api_key=${RIOT_API_KEY}`;
        const matchesResp = await axios.get(matchesUrl);
        const matchIds = matchesResp.data;

        if (!matchIds || matchIds.length === 0) return res.status(404).json({ error: "No se encontraron partidas." });

        // 3. Procesar partidas
        const matchesData = await Promise.all(matchIds.map(async (matchId) => {
            try {
                const url = `https://${REGION_ROUTING}.api.riotgames.com/lol/match/v5/matches/${matchId}?api_key=${RIOT_API_KEY}`;
                const resp = await axios.get(url);
                const info = resp.data.info;
                const p = info.participants.find(part => part.puuid === puuid);

                return {
                    id: matchId,
                    date: new Date(info.gameEndTimestamp).toLocaleDateString(),
                    timestamp: info.gameEndTimestamp, // Para ordenar gráficas
                    gameMode: info.gameMode,
                    gameDuration: (info.gameDuration / 60).toFixed(0),
                    win: p.win,
                    championName: p.championName,
                    role: p.teamPosition, 
                    kills: p.kills,
                    deaths: p.deaths,
                    assists: p.assists,
                    kda: ((p.kills + p.assists) / Math.max(1, p.deaths)).toFixed(2),
                    damageDealt: p.totalDamageDealtToChampions,
                    gold: p.goldEarned,
                    cs: p.totalMinionsKilled + p.neutralMinionsKilled,
                    csMin: ((p.totalMinionsKilled + p.neutralMinionsKilled) / (info.gameDuration / 60)).toFixed(1),
                    visionScore: p.visionScore,
                    wardsPlaced: p.wardsPlaced,
                    wardsKilled: p.wardsKilled,
                    detectorWardsPlaced: p.detectorWardsPlaced,
                    items: [p.item0, p.item1, p.item2, p.item3, p.item4, p.item5],
                    spells: [SPELL_MAP[p.summoner1Id] || "S1", SPELL_MAP[p.summoner2Id] || "S2"],
                    runes: {
                        primary: RUNE_STYLES[p.perks.styles[0].style] || "Unknown",
                        secondary: RUNE_STYLES[p.perks.styles[1].style] || "Unknown"
                    },
                    timeDead: p.totalTimeSpentDead 
                };
            } catch (err) { return null; }
        }));

        res.json(matchesData.filter(m => m !== null));

    } catch (error) {
        console.error("❌ Error Riot:", error.response?.status, error.response?.data?.status?.message);
        const status = error.response?.status || 500;
        const msg = error.response?.data?.status?.message || "Error interno";
        res.status(status).json({ error: `Riot API Error: ${msg}` });
    }
});

const PORT = 3000;
app.listen(PORT, () => {
    console.log(`✅ Servidor Dinámico listo en http://localhost:${PORT}`);
});