const express = require('express');
const Database = require('better-sqlite3');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
// Only answer requests addressed to this Mac, so a website can't reach the API
// by pointing its own domain name at 127.0.0.1.
app.use((req, res, next) => {
  if (['localhost', '127.0.0.1'].includes(req.hostname)) return next();
  res.status(403).end();
});
app.use(express.json());

// Get database path - use DATA_PATH for Electron app, or current directory for development
const dataPath = process.env.DATA_PATH || __dirname;
const dbPath = path.join(dataPath, 'emotions.db');
console.log('Database path:', dbPath);

// Initialize SQLite database
const db = new Database(dbPath);

// Check if we need to migrate the table
function migrateDatabase() {
  // Check if old table exists
  const tableInfo = db.prepare("PRAGMA table_info(emotions)").all();
  const hasValence = tableInfo.some(c => c.name === 'valence');

  if (tableInfo.length > 0) {
    // Table exists, check if we need to add valence column
    try {
      // Create new table with correct schema including valence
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

      // Copy data from old table
      const validColumns = ['id', 'emotion_tags', 'trigger_tags', 'body_tags', 'need_tags', 'action_tags', 'response_tags', 'intensity', 'valence', 'note', 'self_analysis', 'thoughts_after', 'date', 'time', 'created_at'];
      const columns = tableInfo.map(c => c.name).filter(n => validColumns.includes(n));

      if (columns.length > 0) {
        const columnList = columns.join(', ');
        db.exec(`INSERT OR IGNORE INTO emotions_new (${columnList}) SELECT ${columnList} FROM emotions`);
      }

      // Drop old table and rename new
      db.exec(`DROP TABLE emotions`);
      db.exec(`ALTER TABLE emotions_new RENAME TO emotions`);
      console.log('Database migrated successfully');
    } catch (e) {
      console.log('Migration note:', e.message);
    }
  } else {
    // Create fresh table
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
}

migrateDatabase();

// Create tags table for custom tag management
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

// Initialize default tags if table is empty
function initializeDefaultTags() {
  const count = db.prepare('SELECT COUNT(*) as count FROM tags').get();
  if (count.count > 0) return;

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

initializeDefaultTags();

// Create daily conclusions table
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

// Daily Conclusions API endpoints

// Get all daily conclusions
app.get('/api/conclusions', (req, res) => {
  try {
    const { year, month } = req.query;
    let stmt;

    if (year && month) {
      const monthStr = month.toString().padStart(2, '0');
      stmt = db.prepare(`
        SELECT * FROM daily_conclusions 
        WHERE date LIKE ? 
        ORDER BY date DESC
      `);
      const conclusions = stmt.all(`${year}-${monthStr}%`);
      res.json(conclusions.map(c => ({
        ...c,
        overall_tags: safeJsonParse(c.overall_tags, [])
      })));
    } else {
      stmt = db.prepare('SELECT * FROM daily_conclusions ORDER BY date DESC');
      const conclusions = stmt.all();
      res.json(conclusions.map(c => ({
        ...c,
        overall_tags: safeJsonParse(c.overall_tags, [])
      })));
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get conclusion by date
app.get('/api/conclusions/:date', (req, res) => {
  try {
    const stmt = db.prepare('SELECT * FROM daily_conclusions WHERE date = ?');
    const conclusion = stmt.get(req.params.date);
    if (conclusion) {
      res.json({
        ...conclusion,
        overall_tags: safeJsonParse(conclusion.overall_tags, [])
      });
    } else {
      res.status(404).json({ error: 'Conclusion not found' });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create or update daily conclusion
app.post('/api/conclusions', (req, res) => {
  try {
    const { date, overall_tags, reflection, message_to_self } = req.body;

    if (!date) {
      return res.status(400).json({ error: 'Date is required' });
    }

    // Check if exists
    const existing = db.prepare('SELECT id FROM daily_conclusions WHERE date = ?').get(date);

    if (existing) {
      // Update
      const stmt = db.prepare(`
        UPDATE daily_conclusions 
        SET overall_tags = ?, reflection = ?, message_to_self = ?, updated_at = datetime('now')
        WHERE date = ?
      `);
      stmt.run(
        JSON.stringify(overall_tags || []),
        reflection || '',
        message_to_self || '',
        date
      );
      res.json({
        id: existing.id,
        date,
        overall_tags: overall_tags || [],
        reflection: reflection || '',
        message_to_self: message_to_self || ''
      });
    } else {
      // Create
      const stmt = db.prepare(`
        INSERT INTO daily_conclusions (date, overall_tags, reflection, message_to_self)
        VALUES (?, ?, ?, ?)
      `);
      const result = stmt.run(
        date,
        JSON.stringify(overall_tags || []),
        reflection || '',
        message_to_self || ''
      );
      res.status(201).json({
        id: result.lastInsertRowid,
        date,
        overall_tags: overall_tags || [],
        reflection: reflection || '',
        message_to_self: message_to_self || ''
      });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Delete daily conclusion
app.delete('/api/conclusions/:date', (req, res) => {
  try {
    const stmt = db.prepare('DELETE FROM daily_conclusions WHERE date = ?');
    const result = stmt.run(req.params.date);

    if (result.changes > 0) {
      res.json({ success: true });
    } else {
      res.status(404).json({ error: 'Conclusion not found' });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Tags API endpoints

// Get all tags
app.get('/api/tags', (req, res) => {
  try {
    const tags = db.prepare('SELECT * FROM tags ORDER BY category, sort_order').all();

    // Group by category
    const grouped = tags.reduce((acc, tag) => {
      if (!acc[tag.category]) acc[tag.category] = [];
      acc[tag.category].push({
        id: tag.tag_id,
        label: tag.label,
        emoji: tag.emoji,
        dbId: tag.id,
        sortOrder: tag.sort_order
      });
      return acc;
    }, {});

    res.json(grouped);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Add new tag
app.post('/api/tags', (req, res) => {
  try {
    const { category, tag_id, label, emoji } = req.body;

    if (!category || !tag_id || !label) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const maxOrder = db.prepare('SELECT MAX(sort_order) as max FROM tags WHERE category = ?').get(category);
    const sortOrder = (maxOrder?.max || 0) + 1;

    const stmt = db.prepare('INSERT INTO tags (category, tag_id, label, emoji, sort_order) VALUES (?, ?, ?, ?, ?)');
    const result = stmt.run(category, tag_id, label, emoji || '📌', sortOrder);

    res.status(201).json({
      id: tag_id,
      label,
      emoji: emoji || '📌',
      dbId: result.lastInsertRowid,
      sortOrder
    });
  } catch (error) {
    if (error.message.includes('UNIQUE constraint')) {
      res.status(400).json({ error: 'Tag ID already exists in this category' });
    } else {
      res.status(500).json({ error: error.message });
    }
  }
});

// Update tag
app.put('/api/tags/:id', (req, res) => {
  try {
    const { label, emoji } = req.body;

    const stmt = db.prepare('UPDATE tags SET label = ?, emoji = ? WHERE id = ?');
    const result = stmt.run(label, emoji || '📌', req.params.id);

    if (result.changes > 0) {
      res.json({ success: true });
    } else {
      res.status(404).json({ error: 'Tag not found' });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Delete tag
app.delete('/api/tags/:id', (req, res) => {
  try {
    const stmt = db.prepare('DELETE FROM tags WHERE id = ?');
    const result = stmt.run(req.params.id);

    if (result.changes > 0) {
      res.json({ success: true });
    } else {
      res.status(404).json({ error: 'Tag not found' });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// API Routes

// Get all emotions
app.get('/api/emotions', (req, res) => {
  try {
    const { year, month } = req.query;
    let stmt;

    if (year && month) {
      const monthStr = month.toString().padStart(2, '0');
      stmt = db.prepare(`
        SELECT * FROM emotions 
        WHERE date LIKE ? 
        ORDER BY date DESC, time DESC
      `);
      const emotions = stmt.all(`${year}-${monthStr}%`);
      res.json(emotions.map(parseEmotionTags));
    } else {
      stmt = db.prepare('SELECT * FROM emotions ORDER BY date DESC, time DESC');
      const emotions = stmt.all();
      res.json(emotions.map(parseEmotionTags));
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Parse JSON tags from database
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

// Get emotion by ID
app.get('/api/emotions/:id', (req, res) => {
  try {
    const stmt = db.prepare('SELECT * FROM emotions WHERE id = ?');
    const emotion = stmt.get(req.params.id);
    if (emotion) {
      res.json(parseEmotionTags(emotion));
    } else {
      res.status(404).json({ error: 'Emotion not found' });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create new emotion
app.post('/api/emotions', (req, res) => {
  try {
    const { emotion_tags, trigger_tags, body_tags, need_tags, action_tags, response_tags, intensity, valence, note, self_analysis, thoughts_after, date, time } = req.body;

    if (intensity === undefined || intensity === null || !date || !time) {
      return res.status(400).json({ error: 'Missing required fields' });
    }
    const intensityValue = parseInt(intensity, 10);
    const valenceValue = valence !== null && valence !== undefined && valence !== '' ? parseInt(valence, 10) : null;

    const stmt = db.prepare(`
      INSERT INTO emotions (emotion_tags, trigger_tags, body_tags, need_tags, action_tags, response_tags, intensity, valence, note, self_analysis, thoughts_after, date, time)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const result = stmt.run(
      JSON.stringify(emotion_tags || []),
      JSON.stringify(trigger_tags || []),
      JSON.stringify(body_tags || []),
      JSON.stringify(need_tags || []),
      JSON.stringify(action_tags || []),
      JSON.stringify(response_tags || []),
      intensityValue,
      valenceValue,
      note || '',
      self_analysis || '',
      thoughts_after || '',
      date,
      time
    );

    res.status(201).json({
      id: result.lastInsertRowid,
      emotion_tags: emotion_tags || [],
      trigger_tags: trigger_tags || [],
      body_tags: body_tags || [],
      need_tags: need_tags || [],
      action_tags: action_tags || [],
      response_tags: response_tags || [],
      intensity: intensityValue,
      valence: valenceValue,
      note: note || '',
      self_analysis: self_analysis || '',
      thoughts_after: thoughts_after || '',
      date,
      time
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update emotion
app.put('/api/emotions/:id', (req, res) => {
  try {
    const { emotion_tags, trigger_tags, body_tags, need_tags, action_tags, response_tags, intensity, valence, note, self_analysis, thoughts_after, date, time } = req.body;
    const intensityValue = parseInt(intensity, 10);
    const valenceValue = valence !== null && valence !== undefined && valence !== '' ? parseInt(valence, 10) : null;

    const stmt = db.prepare(`
      UPDATE emotions 
      SET emotion_tags = ?, trigger_tags = ?, body_tags = ?, need_tags = ?, action_tags = ?, response_tags = ?,
          intensity = ?, valence = ?, note = ?, self_analysis = ?, thoughts_after = ?, date = ?, time = ?
      WHERE id = ?
    `);

    const result = stmt.run(
      JSON.stringify(emotion_tags || []),
      JSON.stringify(trigger_tags || []),
      JSON.stringify(body_tags || []),
      JSON.stringify(need_tags || []),
      JSON.stringify(action_tags || []),
      JSON.stringify(response_tags || []),
      intensityValue,
      valenceValue,
      note || '',
      self_analysis || '',
      thoughts_after || '',
      date,
      time,
      req.params.id
    );

    if (result.changes > 0) {
      res.json({
        id: req.params.id,
        emotion_tags,
        trigger_tags,
        body_tags,
        need_tags,
        action_tags,
        response_tags,
        intensity: intensityValue,
        valence: valenceValue,
        note,
        self_analysis,
        thoughts_after,
        date,
        time
      });
    } else {
      res.status(404).json({ error: 'Emotion not found' });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Delete emotion
app.delete('/api/emotions/:id', (req, res) => {
  try {
    const stmt = db.prepare('DELETE FROM emotions WHERE id = ?');
    const result = stmt.run(req.params.id);

    if (result.changes > 0) {
      res.json({ message: 'Emotion deleted successfully' });
    } else {
      res.status(404).json({ error: 'Emotion not found' });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get emotions statistics
app.get('/api/stats', (req, res) => {
  try {
    const allEmotions = db.prepare('SELECT * FROM emotions').all().map(parseEmotionTags);

    // Count emotion tags
    const emotionCounts = {};
    const triggerCounts = {};
    const bodyCounts = {};
    const needCounts = {};
    const actionCounts = {};
    const responseCounts = {};

    allEmotions.forEach(entry => {
      entry.emotion_tags.forEach(tag => {
        emotionCounts[tag] = (emotionCounts[tag] || 0) + 1;
      });
      entry.trigger_tags.forEach(tag => {
        triggerCounts[tag] = (triggerCounts[tag] || 0) + 1;
      });
      entry.body_tags.forEach(tag => {
        bodyCounts[tag] = (bodyCounts[tag] || 0) + 1;
      });
      entry.need_tags.forEach(tag => {
        needCounts[tag] = (needCounts[tag] || 0) + 1;
      });
      entry.action_tags.forEach(tag => {
        actionCounts[tag] = (actionCounts[tag] || 0) + 1;
      });
      entry.response_tags.forEach(tag => {
        responseCounts[tag] = (responseCounts[tag] || 0) + 1;
      });
    });

    const sortByCount = (obj) => Object.entries(obj)
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count);

    const avgIntensity = allEmotions.length > 0
      ? allEmotions.reduce((sum, e) => sum + e.intensity, 0) / allEmotions.length
      : 0;

    const emotionsWithValence = allEmotions.filter(e => e.valence !== null && e.valence !== undefined);
    const avgValence = emotionsWithValence.length > 0
      ? emotionsWithValence.reduce((sum, e) => sum + e.valence, 0) / emotionsWithValence.length
      : null;

    // Calculate total word count from all text fields (separate English words and Chinese characters)
    let totalEnglishWords = 0;
    let totalChineseChars = 0;
    
    // Helper function to count English words and Chinese characters separately
    const countText = (text) => {
      // Handle null, undefined, or non-string values
      if (text === null || text === undefined) return { words: 0, chars: 0 };
      if (typeof text !== 'string') {
        try {
          text = String(text);
        } catch {
          return { words: 0, chars: 0 };
        }
      }
      
      const trimmed = text.trim();
      if (trimmed.length === 0) return { words: 0, chars: 0 };
      
      // Count Chinese characters (CJK Unified Ideographs: \u4e00-\u9fff)
      // Also includes CJK Extension A (\u3400-\u4dbf) and other CJK ranges
      const chineseRegex = /[\u4e00-\u9fff\u3400-\u4dbf\uf900-\ufaff]/g;
      const chineseMatches = trimmed.match(chineseRegex);
      const chineseCount = chineseMatches ? chineseMatches.length : 0;
      
      // Remove Chinese characters to count English words
      const textWithoutChinese = trimmed.replace(chineseRegex, ' ').trim();
      
      // Count English words (split by whitespace)
      const englishWords = textWithoutChinese.split(/\s+/).filter(word => {
        // Only count words that contain at least one letter or number
        return word.length > 0 && /[a-zA-Z0-9]/.test(word);
      });
      const englishCount = englishWords.length;
      
      return { words: englishCount, chars: chineseCount };
    };
    
    // Count from emotions table: note, self_analysis, thoughts_after
    allEmotions.forEach(entry => {
      const noteCount = countText(entry.note);
      const selfAnalysisCount = countText(entry.self_analysis);
      const thoughtsAfterCount = countText(entry.thoughts_after);
      
      totalEnglishWords += noteCount.words + selfAnalysisCount.words + thoughtsAfterCount.words;
      totalChineseChars += noteCount.chars + selfAnalysisCount.chars + thoughtsAfterCount.chars;
    });
    
    // Count from daily_conclusions table: reflection, message_to_self
    const allConclusions = db.prepare('SELECT reflection, message_to_self FROM daily_conclusions').all();
    allConclusions.forEach(conclusion => {
      const reflectionCount = countText(conclusion.reflection);
      const messageCount = countText(conclusion.message_to_self);
      
      totalEnglishWords += reflectionCount.words + messageCount.words;
      totalChineseChars += reflectionCount.chars + messageCount.chars;
    });

    // Debug: log word count
    console.log(`Word count calculated: ${totalEnglishWords} English words, ${totalChineseChars} Chinese characters`);

    res.json({
      emotionCounts: sortByCount(emotionCounts),
      triggerCounts: sortByCount(triggerCounts),
      bodyCounts: sortByCount(bodyCounts),
      needCounts: sortByCount(needCounts),
      actionCounts: sortByCount(actionCounts),
      responseCounts: sortByCount(responseCounts),
      averageIntensity: avgIntensity,
      averageValence: avgValence,
      totalEntries: allEmotions.length,
      totalEnglishWords: totalEnglishWords,
      totalChineseChars: totalChineseChars
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get entries for a specific date (for daily chart)
app.get('/api/daily-chart/:date', (req, res) => {
  try {
    const { date } = req.params;
    const entries = db.prepare('SELECT time, intensity, valence FROM emotions WHERE date = ? ORDER BY time').all(date);
    
    // Format for chart - each entry is a data point
    const chartData = entries.map(e => ({
      time: e.time,
      intensity: e.intensity,
      valence: e.valence
    }));
    
    res.json(chartData);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get trend data for charts
app.get('/api/trends', (req, res) => {
  try {
    const { period } = req.query; // 'day', 'week', 'month', 'year'
    const allEmotions = db.prepare('SELECT date, intensity, valence FROM emotions ORDER BY date').all();

    // Group by date first, filtering out zero values
    const byDate = {};
    allEmotions.forEach(e => {
      if (!byDate[e.date]) {
        byDate[e.date] = { intensities: [], valences: [] };
      }
      // Only include non-zero intensity values
      if (e.intensity !== null && e.intensity !== undefined && e.intensity !== 0) {
        byDate[e.date].intensities.push(e.intensity);
      }
      // Only include non-zero valence values
      if (e.valence !== null && e.valence !== undefined && e.valence !== 0) {
        byDate[e.date].valences.push(e.valence);
      }
    });

    // Calculate daily averages, only for days with data
    const dailyData = Object.entries(byDate)
      .filter(([date, data]) => data.intensities.length > 0 || data.valences.length > 0) // Only days with at least one non-zero value
      .map(([date, data]) => ({
        date,
        avgIntensity: data.intensities.length > 0 
          ? data.intensities.reduce((a, b) => a + b, 0) / data.intensities.length 
          : null,
        avgValence: data.valences.length > 0 
          ? data.valences.reduce((a, b) => a + b, 0) / data.valences.length 
          : null,
        count: data.intensities.length + data.valences.length
      }))
      .filter(d => d.avgIntensity !== null || d.avgValence !== null) // Only include days with at least one average
      .sort((a, b) => a.date.localeCompare(b.date));

    // Aggregate based on period
    let trendData = [];
    
    if (period === 'day' || !period) {
      // Last 30 days
      trendData = dailyData.slice(-30);
    } else if (period === 'week') {
      // Group by week - average of daily averages
      const weeklyData = {};
      dailyData.forEach(d => {
        const date = new Date(d.date);
        const weekStart = new Date(date);
        weekStart.setDate(date.getDate() - date.getDay());
        const weekKey = weekStart.toISOString().split('T')[0];
        
        if (!weeklyData[weekKey]) {
          weeklyData[weekKey] = { intensities: [], valences: [], counts: [] };
        }
        // Only include days with valid averages
        if (d.avgIntensity !== null) {
          weeklyData[weekKey].intensities.push(d.avgIntensity);
        }
        if (d.avgValence !== null) {
          weeklyData[weekKey].valences.push(d.avgValence);
        }
        weeklyData[weekKey].counts.push(d.count);
      });
      
      // Only include weeks with at least one day of data
      trendData = Object.entries(weeklyData)
        .filter(([date, data]) => data.intensities.length > 0 || data.valences.length > 0)
        .map(([date, data]) => ({
          date,
          avgIntensity: data.intensities.length > 0 
            ? data.intensities.reduce((a, b) => a + b, 0) / data.intensities.length 
            : null,
          avgValence: data.valences.length > 0 
            ? data.valences.reduce((a, b) => a + b, 0) / data.valences.length 
            : null,
          count: data.counts.reduce((a, b) => a + b, 0)
        }))
        .sort((a, b) => a.date.localeCompare(b.date))
        .slice(-12);
    } else if (period === 'month') {
      // Group by month - average of daily averages
      const monthlyData = {};
      dailyData.forEach(d => {
        const monthKey = d.date.substring(0, 7); // YYYY-MM
        
        if (!monthlyData[monthKey]) {
          monthlyData[monthKey] = { intensities: [], valences: [], counts: [] };
        }
        // Only include days with valid averages
        if (d.avgIntensity !== null) {
          monthlyData[monthKey].intensities.push(d.avgIntensity);
        }
        if (d.avgValence !== null) {
          monthlyData[monthKey].valences.push(d.avgValence);
        }
        monthlyData[monthKey].counts.push(d.count);
      });
      
      // Only include months with at least one day of data
      trendData = Object.entries(monthlyData)
        .filter(([date, data]) => data.intensities.length > 0 || data.valences.length > 0)
        .map(([date, data]) => ({
          date,
          avgIntensity: data.intensities.length > 0 
            ? data.intensities.reduce((a, b) => a + b, 0) / data.intensities.length 
            : null,
          avgValence: data.valences.length > 0 
            ? data.valences.reduce((a, b) => a + b, 0) / data.valences.length 
            : null,
          count: data.counts.reduce((a, b) => a + b, 0)
        }))
        .sort((a, b) => a.date.localeCompare(b.date))
        .slice(-12);
    } else if (period === 'year') {
      // Group by year - average of daily averages
      const yearlyData = {};
      dailyData.forEach(d => {
        const yearKey = d.date.substring(0, 4); // YYYY
        
        if (!yearlyData[yearKey]) {
          yearlyData[yearKey] = { intensities: [], valences: [], counts: [] };
        }
        // Only include days with valid averages
        if (d.avgIntensity !== null) {
          yearlyData[yearKey].intensities.push(d.avgIntensity);
        }
        if (d.avgValence !== null) {
          yearlyData[yearKey].valences.push(d.avgValence);
        }
        yearlyData[yearKey].counts.push(d.count);
      });
      
      // Only include years with at least one day of data
      trendData = Object.entries(yearlyData)
        .filter(([date, data]) => data.intensities.length > 0 || data.valences.length > 0)
        .map(([date, data]) => ({
          date,
          avgIntensity: data.intensities.length > 0 
            ? data.intensities.reduce((a, b) => a + b, 0) / data.intensities.length 
            : null,
          avgValence: data.valences.length > 0 
            ? data.valences.reduce((a, b) => a + b, 0) / data.valences.length 
            : null,
          count: data.counts.reduce((a, b) => a + b, 0)
        }))
        .sort((a, b) => a.date.localeCompare(b.date));
    }

    res.json(trendData);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Serve static files - for Electron, serve from client-build folder
const clientBuildPath = process.env.NODE_ENV === 'production' 
  ? path.join(process.resourcesPath || __dirname, 'client-build')
  : path.join(__dirname, 'client-build');

app.use(express.static(clientBuildPath));
app.get('*', (req, res) => {
  res.sendFile(path.join(clientBuildPath, 'index.html'));
});

// Only start server if not being required as a module (for Electron)
if (require.main === module || process.env.START_SERVER === 'true') {
  app.listen(PORT, '127.0.0.1', () => {
    console.log(`🌟 Emotion Tracker server running on http://localhost:${PORT}`);
  });
}

// Export for Electron
module.exports = { app, db };

// Graceful shutdown
process.on('SIGINT', () => {
  db.close();
  process.exit(0);
});

