const { app: electronApp, BrowserWindow, shell } = require('electron');
const path = require('path');
const express = require('express');
const Database = require('better-sqlite3');

let mainWindow;
let server;
let db;

const PORT = 3001;
const HOST = '127.0.0.1'; // local connections only

function getDataPath() {
  const userDataPath = electronApp.getPath('userData');
  return userDataPath;
}

function startServer() {
  return new Promise((resolve, reject) => {
    try {
      const expressApp = express();
      
      // Only answer requests addressed to this Mac, so a website can't reach the API
      // by pointing its own domain name at 127.0.0.1.
      expressApp.use((req, res, next) => {
        if (['localhost', '127.0.0.1'].includes(req.hostname)) return next();
        res.status(403).end();
      });
      expressApp.use(express.json());
      
      const dataPath = getDataPath();
      const dbPath = path.join(dataPath, 'emotions.db');
      console.log('Database path:', dbPath);
      
      db = new Database(dbPath);
      
      setupDatabase(db);
      setupRoutes(expressApp, db);
      
      const clientBuildPath = electronApp.isPackaged 
        ? path.join(process.resourcesPath, 'client-build')
        : path.join(__dirname, 'client-build');
      
      console.log('Client build path:', clientBuildPath);
      
      expressApp.use(express.static(clientBuildPath));
      expressApp.get('*', (req, res) => {
        res.sendFile(path.join(clientBuildPath, 'index.html'));
      });
      
      server = expressApp.listen(PORT, HOST, () => {
        console.log(`🌟 Emotion Tracker server running on http://localhost:${PORT}`);
        resolve();
      });
      
      server.on('error', (err) => {
        console.error('Server error:', err);
        reject(err);
      });
      
    } catch (err) {
      console.error('Failed to start server:', err);
      reject(err);
    }
  });
}

function setupDatabase(db) {
  const tableInfo = db.prepare("PRAGMA table_info(emotions)").all();

  if (tableInfo.length > 0) {
    try {
      db.exec(`
        CREATE TABLE IF NOT EXISTS emotions_new (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          emotion_tags TEXT,
          trigger_tags TEXT,
          body_tags TEXT,
          need_tags TEXT,
          action_tags TEXT,
          response_tags TEXT,
          intensity INTEGER CHECK(intensity >= 0 AND intensity <= 5),
          valence INTEGER CHECK(valence IS NULL OR (valence >= -5 AND valence <= 5)),
          note TEXT,
          self_analysis TEXT,
          thoughts_after TEXT,
          date TEXT NOT NULL,
          time TEXT NOT NULL,
          created_at TEXT DEFAULT (datetime('now'))
        )
      `);

      const validColumns = ['id', 'emotion_tags', 'trigger_tags', 'body_tags', 'need_tags', 'action_tags', 'response_tags', 'intensity', 'valence', 'note', 'self_analysis', 'thoughts_after', 'date', 'time', 'created_at'];
      const columns = tableInfo.map(c => c.name).filter(n => validColumns.includes(n));

      if (columns.length > 0) {
        const columnList = columns.join(', ');
        db.exec(`INSERT OR IGNORE INTO emotions_new (${columnList}) SELECT ${columnList} FROM emotions`);
      }

      db.exec(`DROP TABLE emotions`);
      db.exec(`ALTER TABLE emotions_new RENAME TO emotions`);
      console.log('Database migrated successfully');
    } catch (e) {
      console.log('Migration note:', e.message);
    }
  } else {
    db.exec(`
      CREATE TABLE IF NOT EXISTS emotions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        emotion_tags TEXT,
        trigger_tags TEXT,
        body_tags TEXT,
        need_tags TEXT,
        action_tags TEXT,
        response_tags TEXT,
        intensity INTEGER CHECK(intensity >= 0 AND intensity <= 5),
        valence INTEGER CHECK(valence IS NULL OR (valence >= -5 AND valence <= 5)),
        note TEXT,
        self_analysis TEXT,
        thoughts_after TEXT,
        date TEXT NOT NULL,
        time TEXT NOT NULL,
        created_at TEXT DEFAULT (datetime('now'))
      )
    `);
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS tags (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category TEXT NOT NULL,
      tag_id TEXT NOT NULL,
      label TEXT NOT NULL,
      emoji TEXT DEFAULT '📌',
      sort_order INTEGER DEFAULT 0,
      UNIQUE(category, tag_id)
    )
  `);

  const count = db.prepare('SELECT COUNT(*) as count FROM tags').get();
  if (count.count === 0) {
    initializeDefaultTags(db);
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS daily_conclusions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL UNIQUE,
      overall_tags TEXT,
      reflection TEXT,
      message_to_self TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    )
  `);
}

function initializeDefaultTags(db) {
  const defaultTags = {
    emotions: [
      { id: 'anxious', label: 'Anxious', emoji: '😰' },
      { id: 'restless', label: 'Restless', emoji: '😣' },
      { id: 'overwhelmed', label: 'Overwhelmed', emoji: '😵' },
      { id: 'angry', label: 'Angry', emoji: '😠' },
      { id: 'panic', label: 'Panic', emoji: '😱' },
      { id: 'tired', label: 'Tired', emoji: '😴' },
      { id: 'numb', label: 'Numb', emoji: '😶' },
      { id: 'sad', label: 'Sad', emoji: '😢' },
      { id: 'hopeless', label: 'Hopeless', emoji: '😞' },
      { id: 'disconnected', label: 'Disconnected', emoji: '🫥' },
      { id: 'shame', label: 'Shame', emoji: '😳' },
      { id: 'self_hate', label: 'Self-hate', emoji: '💔' },
    ],
    triggers: [
      { id: 'pressure', label: 'Pressure', emoji: '🏋️' },
      { id: 'conflict', label: 'Conflict', emoji: '⚔️' },
      { id: 'authority', label: 'Authority', emoji: '👔' },
      { id: 'social', label: 'Social', emoji: '👥' },
      { id: 'rejection', label: 'Rejection', emoji: '🚫' },
      { id: 'uncertainty', label: 'Uncertainty', emoji: '❓' },
      { id: 'noise', label: 'Noise', emoji: '🔊' },
      { id: 'lack_of_sleep', label: 'Lack of Sleep', emoji: '🛏️' },
      { id: 'hunger_low_energy', label: 'Hunger/Low Energy', emoji: '🍽️' },
      { id: 'time_crunch', label: 'Time Crunch', emoji: '⏰' },
      { id: 'memory', label: 'Memory', emoji: '🧠' },
      { id: 'body_discomfort', label: 'Body Discomfort', emoji: '🤕' },
    ],
    body: [
      { id: 'chest_tight', label: 'Chest Tight', emoji: '💗' },
      { id: 'short_breath', label: 'Short Breath', emoji: '💨' },
      { id: 'throat_tight', label: 'Throat Tight', emoji: '🗣️' },
      { id: 'nausea', label: 'Nausea', emoji: '🤢' },
      { id: 'stomach_drop', label: 'Stomach Drop', emoji: '⬇️' },
      { id: 'tense_shoulders', label: 'Tense Shoulders', emoji: '🦴' },
      { id: 'clenched_jaw', label: 'Clenched Jaw', emoji: '😬' },
      { id: 'restless_legs', label: 'Restless Legs', emoji: '🦵' },
      { id: 'racing_heart', label: 'Racing Heart', emoji: '💓' },
      { id: 'headache', label: 'Headache', emoji: '🤕' },
      { id: 'heavy_eyes', label: 'Heavy Eyes', emoji: '👁️' },
      { id: 'foggy_head', label: 'Foggy Head', emoji: '🌫️' },
    ],
    needs: [
      { id: 'rest', label: 'Rest', emoji: '🛋️' },
      { id: 'safety', label: 'Safety', emoji: '🛡️' },
      { id: 'clarity', label: 'Clarity', emoji: '💡' },
      { id: 'control', label: 'Control', emoji: '🎮' },
      { id: 'comfort', label: 'Comfort', emoji: '🤗' },
      { id: 'connection', label: 'Connection', emoji: '🤝' },
      { id: 'space', label: 'Space', emoji: '🌌' },
      { id: 'movement', label: 'Movement', emoji: '🏃' },
    ],
    actions: [
      { id: 'water', label: 'Drink Water', emoji: '💧' },
      { id: 'posture_reset', label: 'Posture Reset', emoji: '🧘' },
      { id: 'name_emotion', label: 'Name Emotion', emoji: '🏷️' },
      { id: 'breathe_1min', label: 'Breathe 1min', emoji: '🌬️' },
      { id: 'grounding_54321', label: 'Grounding 5-4-3-2-1', emoji: '🌍' },
      { id: 'short_walk', label: 'Short Walk', emoji: '🚶' },
      { id: 'music_reset', label: 'Music Reset', emoji: '🎵' },
      { id: 'stretch', label: 'Stretch', emoji: '🤸' },
      { id: 'journal_long', label: 'Journal', emoji: '📓' },
      { id: 'talk_to_someone', label: 'Talk to Someone', emoji: '💬' },
    ],
    response: [
      { id: 'fight', label: 'Fight', emoji: '👊' },
      { id: 'flight', label: 'Flight', emoji: '🏃' },
      { id: 'freeze', label: 'Freeze', emoji: '🧊' },
      { id: 'fawn', label: 'Fawn', emoji: '🦌' },
    ],
  };

  const stmt = db.prepare('INSERT INTO tags (category, tag_id, label, emoji, sort_order) VALUES (?, ?, ?, ?, ?)');

  Object.entries(defaultTags).forEach(([category, tags]) => {
    tags.forEach((tag, index) => {
      stmt.run(category, tag.id, tag.label, tag.emoji, index);
    });
  });

  console.log('Default tags initialized');
}

function setupRoutes(expressApp, db) {
  function parseEmotionTags(emotion) {
    return {
      ...emotion,
      emotion_tags: safeJsonParse(emotion.emotion_tags, []),
      trigger_tags: safeJsonParse(emotion.trigger_tags, []),
      body_tags: safeJsonParse(emotion.body_tags, []),
      need_tags: safeJsonParse(emotion.need_tags, []),
      action_tags: safeJsonParse(emotion.action_tags, []),
      response_tags: safeJsonParse(emotion.response_tags, []),
    };
  }

  function safeJsonParse(str, fallback) {
    if (!str) return fallback;
    try {
      const parsed = JSON.parse(str);
      return Array.isArray(parsed) ? parsed : [str];
    } catch {
      return str ? [str] : fallback;
    }
  }

  // Conclusions API
  expressApp.get('/api/conclusions', (req, res) => {
    try {
      const { year, month } = req.query;
      let stmt;
      if (year && month) {
        const monthStr = month.toString().padStart(2, '0');
        stmt = db.prepare(`SELECT * FROM daily_conclusions WHERE date LIKE ? ORDER BY date DESC`);
        const conclusions = stmt.all(`${year}-${monthStr}%`);
        res.json(conclusions.map(c => ({ ...c, overall_tags: safeJsonParse(c.overall_tags, []) })));
      } else {
        stmt = db.prepare('SELECT * FROM daily_conclusions ORDER BY date DESC');
        const conclusions = stmt.all();
        res.json(conclusions.map(c => ({ ...c, overall_tags: safeJsonParse(c.overall_tags, []) })));
      }
    } catch (error) { res.status(500).json({ error: error.message }); }
  });

  expressApp.get('/api/conclusions/:date', (req, res) => {
    try {
      const stmt = db.prepare('SELECT * FROM daily_conclusions WHERE date = ?');
      const conclusion = stmt.get(req.params.date);
      if (conclusion) {
        res.json({ ...conclusion, overall_tags: safeJsonParse(conclusion.overall_tags, []) });
      } else {
        res.status(404).json({ error: 'Conclusion not found' });
      }
    } catch (error) { res.status(500).json({ error: error.message }); }
  });

  expressApp.post('/api/conclusions', (req, res) => {
    try {
      const { date, overall_tags, reflection, message_to_self } = req.body;
      if (!date) return res.status(400).json({ error: 'Date is required' });
      
      const existing = db.prepare('SELECT id FROM daily_conclusions WHERE date = ?').get(date);
      if (existing) {
        db.prepare(`UPDATE daily_conclusions SET overall_tags = ?, reflection = ?, message_to_self = ?, updated_at = datetime('now') WHERE date = ?`)
          .run(JSON.stringify(overall_tags || []), reflection || '', message_to_self || '', date);
        res.json({ id: existing.id, date, overall_tags: overall_tags || [], reflection: reflection || '', message_to_self: message_to_self || '' });
      } else {
        const result = db.prepare(`INSERT INTO daily_conclusions (date, overall_tags, reflection, message_to_self) VALUES (?, ?, ?, ?)`)
          .run(date, JSON.stringify(overall_tags || []), reflection || '', message_to_self || '');
        res.status(201).json({ id: result.lastInsertRowid, date, overall_tags: overall_tags || [], reflection: reflection || '', message_to_self: message_to_self || '' });
      }
    } catch (error) { res.status(500).json({ error: error.message }); }
  });

  expressApp.delete('/api/conclusions/:date', (req, res) => {
    try {
      const result = db.prepare('DELETE FROM daily_conclusions WHERE date = ?').run(req.params.date);
      if (result.changes > 0) res.json({ success: true });
      else res.status(404).json({ error: 'Conclusion not found' });
    } catch (error) { res.status(500).json({ error: error.message }); }
  });

  // Tags API
  expressApp.get('/api/tags', (req, res) => {
    try {
      const tags = db.prepare('SELECT * FROM tags ORDER BY category, sort_order').all();
      const grouped = tags.reduce((acc, tag) => {
        if (!acc[tag.category]) acc[tag.category] = [];
        acc[tag.category].push({ id: tag.tag_id, label: tag.label, emoji: tag.emoji, dbId: tag.id, sortOrder: tag.sort_order });
        return acc;
      }, {});
      res.json(grouped);
    } catch (error) { res.status(500).json({ error: error.message }); }
  });

  expressApp.post('/api/tags', (req, res) => {
    try {
      const { category, tag_id, label, emoji } = req.body;
      if (!category || !tag_id || !label) return res.status(400).json({ error: 'Missing required fields' });
      const maxOrder = db.prepare('SELECT MAX(sort_order) as max FROM tags WHERE category = ?').get(category);
      const sortOrder = (maxOrder?.max || 0) + 1;
      const result = db.prepare('INSERT INTO tags (category, tag_id, label, emoji, sort_order) VALUES (?, ?, ?, ?, ?)').run(category, tag_id, label, emoji || '📌', sortOrder);
      res.status(201).json({ id: tag_id, label, emoji: emoji || '📌', dbId: result.lastInsertRowid, sortOrder });
    } catch (error) {
      if (error.message.includes('UNIQUE constraint')) res.status(400).json({ error: 'Tag ID already exists' });
      else res.status(500).json({ error: error.message });
    }
  });

  expressApp.put('/api/tags/:id', (req, res) => {
    try {
      const { label, emoji } = req.body;
      const result = db.prepare('UPDATE tags SET label = ?, emoji = ? WHERE id = ?').run(label, emoji || '📌', req.params.id);
      if (result.changes > 0) res.json({ success: true });
      else res.status(404).json({ error: 'Tag not found' });
    } catch (error) { res.status(500).json({ error: error.message }); }
  });

  expressApp.delete('/api/tags/:id', (req, res) => {
    try {
      const result = db.prepare('DELETE FROM tags WHERE id = ?').run(req.params.id);
      if (result.changes > 0) res.json({ success: true });
      else res.status(404).json({ error: 'Tag not found' });
    } catch (error) { res.status(500).json({ error: error.message }); }
  });

  // Emotions API
  expressApp.get('/api/emotions', (req, res) => {
    try {
      const { year, month } = req.query;
      let stmt;
      if (year && month) {
        const monthStr = month.toString().padStart(2, '0');
        stmt = db.prepare(`SELECT * FROM emotions WHERE date LIKE ? ORDER BY date DESC, time DESC`);
        res.json(stmt.all(`${year}-${monthStr}%`).map(parseEmotionTags));
      } else {
        stmt = db.prepare('SELECT * FROM emotions ORDER BY date DESC, time DESC');
        res.json(stmt.all().map(parseEmotionTags));
      }
    } catch (error) { res.status(500).json({ error: error.message }); }
  });

  expressApp.get('/api/emotions/:id', (req, res) => {
    try {
      const emotion = db.prepare('SELECT * FROM emotions WHERE id = ?').get(req.params.id);
      if (emotion) res.json(parseEmotionTags(emotion));
      else res.status(404).json({ error: 'Emotion not found' });
    } catch (error) { res.status(500).json({ error: error.message }); }
  });

  expressApp.post('/api/emotions', (req, res) => {
    try {
      const { emotion_tags, trigger_tags, body_tags, need_tags, action_tags, response_tags, intensity, valence, note, self_analysis, thoughts_after, date, time } = req.body;
      if (intensity === undefined || intensity === null || !date || !time) return res.status(400).json({ error: 'Missing required fields' });
      
      const intensityValue = parseInt(intensity, 10);
      const valenceValue = valence !== null && valence !== undefined && valence !== '' ? parseInt(valence, 10) : null;

      const result = db.prepare(`INSERT INTO emotions (emotion_tags, trigger_tags, body_tags, need_tags, action_tags, response_tags, intensity, valence, note, self_analysis, thoughts_after, date, time) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
        .run(JSON.stringify(emotion_tags || []), JSON.stringify(trigger_tags || []), JSON.stringify(body_tags || []), JSON.stringify(need_tags || []), JSON.stringify(action_tags || []), JSON.stringify(response_tags || []), intensityValue, valenceValue, note || '', self_analysis || '', thoughts_after || '', date, time);

      res.status(201).json({ id: result.lastInsertRowid, emotion_tags: emotion_tags || [], trigger_tags: trigger_tags || [], body_tags: body_tags || [], need_tags: need_tags || [], action_tags: action_tags || [], response_tags: response_tags || [], intensity: intensityValue, valence: valenceValue, note: note || '', self_analysis: self_analysis || '', thoughts_after: thoughts_after || '', date, time });
    } catch (error) { res.status(500).json({ error: error.message }); }
  });

  expressApp.put('/api/emotions/:id', (req, res) => {
    try {
      const { emotion_tags, trigger_tags, body_tags, need_tags, action_tags, response_tags, intensity, valence, note, self_analysis, thoughts_after, date, time } = req.body;
      const intensityValue = parseInt(intensity, 10);
      const valenceValue = valence !== null && valence !== undefined && valence !== '' ? parseInt(valence, 10) : null;

      const result = db.prepare(`UPDATE emotions SET emotion_tags = ?, trigger_tags = ?, body_tags = ?, need_tags = ?, action_tags = ?, response_tags = ?, intensity = ?, valence = ?, note = ?, self_analysis = ?, thoughts_after = ?, date = ?, time = ? WHERE id = ?`)
        .run(JSON.stringify(emotion_tags || []), JSON.stringify(trigger_tags || []), JSON.stringify(body_tags || []), JSON.stringify(need_tags || []), JSON.stringify(action_tags || []), JSON.stringify(response_tags || []), intensityValue, valenceValue, note || '', self_analysis || '', thoughts_after || '', date, time, req.params.id);

      if (result.changes > 0) res.json({ id: req.params.id, emotion_tags, trigger_tags, body_tags, need_tags, action_tags, response_tags, intensity: intensityValue, valence: valenceValue, note, self_analysis, thoughts_after, date, time });
      else res.status(404).json({ error: 'Emotion not found' });
    } catch (error) { res.status(500).json({ error: error.message }); }
  });

  expressApp.delete('/api/emotions/:id', (req, res) => {
    try {
      const result = db.prepare('DELETE FROM emotions WHERE id = ?').run(req.params.id);
      if (result.changes > 0) res.json({ message: 'Emotion deleted successfully' });
      else res.status(404).json({ error: 'Emotion not found' });
    } catch (error) { res.status(500).json({ error: error.message }); }
  });

  // Stats API
  expressApp.get('/api/stats', (req, res) => {
    try {
      const allEmotions = db.prepare('SELECT * FROM emotions').all().map(parseEmotionTags);
      
      const emotionCounts = {}, triggerCounts = {}, bodyCounts = {}, needCounts = {}, actionCounts = {}, responseCounts = {};
      allEmotions.forEach(entry => {
        entry.emotion_tags.forEach(tag => { emotionCounts[tag] = (emotionCounts[tag] || 0) + 1; });
        entry.trigger_tags.forEach(tag => { triggerCounts[tag] = (triggerCounts[tag] || 0) + 1; });
        entry.body_tags.forEach(tag => { bodyCounts[tag] = (bodyCounts[tag] || 0) + 1; });
        entry.need_tags.forEach(tag => { needCounts[tag] = (needCounts[tag] || 0) + 1; });
        entry.action_tags.forEach(tag => { actionCounts[tag] = (actionCounts[tag] || 0) + 1; });
        entry.response_tags.forEach(tag => { responseCounts[tag] = (responseCounts[tag] || 0) + 1; });
      });

      const sortByCount = (obj) => Object.entries(obj).map(([tag, count]) => ({ tag, count })).sort((a, b) => b.count - a.count);
      const avgIntensity = allEmotions.length > 0 ? allEmotions.reduce((sum, e) => sum + e.intensity, 0) / allEmotions.length : 0;
      const emotionsWithValence = allEmotions.filter(e => e.valence !== null && e.valence !== undefined);
      const avgValence = emotionsWithValence.length > 0 ? emotionsWithValence.reduce((sum, e) => sum + e.valence, 0) / emotionsWithValence.length : null;

      let totalEnglishWords = 0, totalChineseChars = 0;
      const countText = (text) => {
        if (text === null || text === undefined) return { words: 0, chars: 0 };
        if (typeof text !== 'string') { try { text = String(text); } catch { return { words: 0, chars: 0 }; } }
        const trimmed = text.trim();
        if (trimmed.length === 0) return { words: 0, chars: 0 };
        const chineseRegex = /[\u4e00-\u9fff\u3400-\u4dbf\uf900-\ufaff]/g;
        const chineseMatches = trimmed.match(chineseRegex);
        const chineseCount = chineseMatches ? chineseMatches.length : 0;
        const textWithoutChinese = trimmed.replace(chineseRegex, ' ').trim();
        const englishWords = textWithoutChinese.split(/\s+/).filter(word => word.length > 0 && /[a-zA-Z0-9]/.test(word));
        return { words: englishWords.length, chars: chineseCount };
      };

      allEmotions.forEach(entry => {
        const nc = countText(entry.note), sc = countText(entry.self_analysis), tc = countText(entry.thoughts_after);
        totalEnglishWords += nc.words + sc.words + tc.words;
        totalChineseChars += nc.chars + sc.chars + tc.chars;
      });

      const allConclusions = db.prepare('SELECT reflection, message_to_self FROM daily_conclusions').all();
      allConclusions.forEach(c => {
        const rc = countText(c.reflection), mc = countText(c.message_to_self);
        totalEnglishWords += rc.words + mc.words;
        totalChineseChars += rc.chars + mc.chars;
      });

      res.json({
        emotionCounts: sortByCount(emotionCounts), triggerCounts: sortByCount(triggerCounts),
        bodyCounts: sortByCount(bodyCounts), needCounts: sortByCount(needCounts),
        actionCounts: sortByCount(actionCounts), responseCounts: sortByCount(responseCounts),
        averageIntensity: avgIntensity, averageValence: avgValence, totalEntries: allEmotions.length,
        totalEnglishWords, totalChineseChars
      });
    } catch (error) { res.status(500).json({ error: error.message }); }
  });

  expressApp.get('/api/daily-chart/:date', (req, res) => {
    try {
      const entries = db.prepare('SELECT time, intensity, valence FROM emotions WHERE date = ? ORDER BY time').all(req.params.date);
      res.json(entries.map(e => ({ time: e.time, intensity: e.intensity, valence: e.valence })));
    } catch (error) { res.status(500).json({ error: error.message }); }
  });

  expressApp.get('/api/trends', (req, res) => {
    try {
      const { period } = req.query;
      const allEmotions = db.prepare('SELECT date, intensity, valence FROM emotions ORDER BY date').all();

      const byDate = {};
      allEmotions.forEach(e => {
        if (!byDate[e.date]) byDate[e.date] = { intensities: [], valences: [] };
        if (e.intensity !== null && e.intensity !== undefined && e.intensity !== 0) byDate[e.date].intensities.push(e.intensity);
        if (e.valence !== null && e.valence !== undefined && e.valence !== 0) byDate[e.date].valences.push(e.valence);
      });

      const dailyData = Object.entries(byDate)
        .filter(([, data]) => data.intensities.length > 0 || data.valences.length > 0)
        .map(([date, data]) => ({
          date,
          avgIntensity: data.intensities.length > 0 ? data.intensities.reduce((a, b) => a + b, 0) / data.intensities.length : null,
          avgValence: data.valences.length > 0 ? data.valences.reduce((a, b) => a + b, 0) / data.valences.length : null,
          count: data.intensities.length + data.valences.length
        }))
        .filter(d => d.avgIntensity !== null || d.avgValence !== null)
        .sort((a, b) => a.date.localeCompare(b.date));

      let trendData = [];
      if (period === 'day' || !period) {
        trendData = dailyData.slice(-30);
      } else if (period === 'week') {
        const weeklyData = {};
        dailyData.forEach(d => {
          const date = new Date(d.date);
          const weekStart = new Date(date); weekStart.setDate(date.getDate() - date.getDay());
          const weekKey = weekStart.toISOString().split('T')[0];
          if (!weeklyData[weekKey]) weeklyData[weekKey] = { intensities: [], valences: [], counts: [] };
          if (d.avgIntensity !== null) weeklyData[weekKey].intensities.push(d.avgIntensity);
          if (d.avgValence !== null) weeklyData[weekKey].valences.push(d.avgValence);
          weeklyData[weekKey].counts.push(d.count);
        });
        trendData = Object.entries(weeklyData).filter(([, data]) => data.intensities.length > 0 || data.valences.length > 0)
          .map(([date, data]) => ({
            date, avgIntensity: data.intensities.length > 0 ? data.intensities.reduce((a, b) => a + b, 0) / data.intensities.length : null,
            avgValence: data.valences.length > 0 ? data.valences.reduce((a, b) => a + b, 0) / data.valences.length : null,
            count: data.counts.reduce((a, b) => a + b, 0)
          })).sort((a, b) => a.date.localeCompare(b.date)).slice(-12);
      } else if (period === 'month') {
        const monthlyData = {};
        dailyData.forEach(d => {
          const monthKey = d.date.substring(0, 7);
          if (!monthlyData[monthKey]) monthlyData[monthKey] = { intensities: [], valences: [], counts: [] };
          if (d.avgIntensity !== null) monthlyData[monthKey].intensities.push(d.avgIntensity);
          if (d.avgValence !== null) monthlyData[monthKey].valences.push(d.avgValence);
          monthlyData[monthKey].counts.push(d.count);
        });
        trendData = Object.entries(monthlyData).filter(([, data]) => data.intensities.length > 0 || data.valences.length > 0)
          .map(([date, data]) => ({
            date, avgIntensity: data.intensities.length > 0 ? data.intensities.reduce((a, b) => a + b, 0) / data.intensities.length : null,
            avgValence: data.valences.length > 0 ? data.valences.reduce((a, b) => a + b, 0) / data.valences.length : null,
            count: data.counts.reduce((a, b) => a + b, 0)
          })).sort((a, b) => a.date.localeCompare(b.date)).slice(-12);
      } else if (period === 'year') {
        const yearlyData = {};
        dailyData.forEach(d => {
          const yearKey = d.date.substring(0, 4);
          if (!yearlyData[yearKey]) yearlyData[yearKey] = { intensities: [], valences: [], counts: [] };
          if (d.avgIntensity !== null) yearlyData[yearKey].intensities.push(d.avgIntensity);
          if (d.avgValence !== null) yearlyData[yearKey].valences.push(d.avgValence);
          yearlyData[yearKey].counts.push(d.count);
        });
        trendData = Object.entries(yearlyData).filter(([, data]) => data.intensities.length > 0 || data.valences.length > 0)
          .map(([date, data]) => ({
            date, avgIntensity: data.intensities.length > 0 ? data.intensities.reduce((a, b) => a + b, 0) / data.intensities.length : null,
            avgValence: data.valences.length > 0 ? data.valences.reduce((a, b) => a + b, 0) / data.valences.length : null,
            count: data.counts.reduce((a, b) => a + b, 0)
          })).sort((a, b) => a.date.localeCompare(b.date));
      }

      res.json(trendData);
    } catch (error) { res.status(500).json({ error: error.message }); }
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    title: 'Emotion Tracker',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js')
    },
    backgroundColor: '#1a1a2e',
    titleBarStyle: 'hiddenInset',
    trafficLightPosition: { x: 15, y: 15 }
  });

  mainWindow.loadURL(`http://localhost:${PORT}`);

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

electronApp.whenReady().then(async () => {
  try {
    await startServer();
    createWindow();
  } catch (err) {
    console.error('Failed to start application:', err);
    electronApp.quit();
  }
});

electronApp.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    electronApp.quit();
  }
});

electronApp.on('activate', () => {
  if (mainWindow === null) {
    createWindow();
  }
});

electronApp.on('before-quit', () => {
  if (server) {
    server.close();
  }
  if (db) {
    db.close();
  }
});
