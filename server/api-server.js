require('dotenv').config();

const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const { Sequelize, DataTypes } = require('sequelize');
const multer = require('multer');
const unzipper = require('unzipper');
const registerGroups = require('./groups');

const PORT = process.env.LOCAL_API_PORT ? Number(process.env.LOCAL_API_PORT) : 4001;
const useSqlite = process.argv.includes('--sqlite');
const localDataDir = path.resolve(process.env.LOCAL_API_DATA_DIR || path.join(__dirname, '..', '.local-api'));
const PUBLIC_BASE = useSqlite ? localDataDir : '/var/www/html';
const UPLOAD_DIR = 'project';

function createSequelize() {
  if (useSqlite) {
    return new Sequelize({
      dialect: 'sqlite',
      storage: path.join(localDataDir, 'db.sqlite'),
      logging: false,
    });
  }

  const { SQLDB, SQLUSER, SQLPASS, SQLHOST, SQLPORT } = process.env;
  if (!SQLDB || !SQLUSER) {
    throw new Error('Database name or user not provided. Set SQLDB/SQLUSER in .env');
  }

  return new Sequelize(SQLDB, SQLUSER, SQLPASS, {
    host: SQLHOST || 'localhost',
    port: SQLPORT || 3306,
    dialect: 'mysql',
    dialectModule: require('mysql2'),
    logging: false,
  });
}

const sequelize = createSequelize();

// --- Модели ---
const Project = sequelize.define('Project', {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  project_access: { type: DataTypes.INTEGER },
  project_name: { type: DataTypes.STRING },
  project_url: { type: DataTypes.STRING },
  user_login: { type: DataTypes.STRING },
}, {
  tableName: 'projects',
  timestamps: true,
  freezeTableName: true,
  indexes: useSqlite ? [{ unique: true, fields: ['user_login', 'project_name'] }] : [],
});

const User = sequelize.define('User', {
  Id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  login: { type: DataTypes.STRING(100), allowNull: false, unique: useSqlite },
  hash: { type: DataTypes.STRING(250), allowNull: false },
  name: { type: DataTypes.STRING(100), allowNull: true },
  lastname: { type: DataTypes.STRING(100), allowNull: true },
  access: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  folder: { type: DataTypes.STRING(100), allowNull: true },
  project: { type: DataTypes.STRING(100), allowNull: true },
}, {
  tableName: 'users',
  timestamps: true,
  freezeTableName: true,
});

// --- Санитизация ---
function sanitize(input) {
  const segment = String(input)
    .replace(/[^a-zA-Z0-9._\-а-яА-ЯёЁ]/g, '_')  // разрешаем кириллицу
    .replace(/_{2,}/g, '_')
    .substring(0, 50);
  return segment === '.' || segment === '..' ? '_' : segment;
}

// --- Multer: сохраняем в /var/www/html/project/login/projectName ---
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const login = sanitize(req.body.login || 'anonymous');
    const projectName = sanitize(req.body.projectName || 'default');

    const uploadDir = path.join(PUBLIC_BASE, UPLOAD_DIR, login, projectName);
    fs.mkdirSync(uploadDir, { recursive: true });
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const name = `${Date.now()}_${sanitize(file.originalname)}`;
    cb(null, name);
  }
});

// 🔐 Фильтрация: только безопасные расширения
const ALLOWED_EXTS = ['.zip'];

function fileFilter(req, file, cb) {
  const ext = path.extname(file.originalname).toLowerCase();

  if (ALLOWED_EXTS.includes(ext)) {
    cb(null, true);
  } else {
    console.warn('Blocked unsafe file type:', ext, 'from', file.originalname);
    cb(new Error(`Недопустимое расширение: ${ext}. Разрешено: ${ALLOWED_EXTS.join(', ')}`), false);
  }
}

const upload = multer({
  storage,
  limits: { fileSize: 200 * 1024 * 1024 }, // 50 MB
  fileFilter
});

// --- Express ---
const app = express();
app.use(cors({ origin: true, credentials: true }));
app.use(express.json());
const updateUserAccess = registerGroups(app, sequelize, User);
if (useSqlite) {
  app.use('/project', express.static(path.join(PUBLIC_BASE, UPLOAD_DIR)));
}

// --- Маршруты ---

app.get('/users', async (req, res) => {
  try {
    const users = await User.findAll();
    res.json(users);
  } catch (err) {
    res.status(500).json({ error: 'Fetch failed' });
  }
});

app.put('/access', async (req, res) => {
  const { login, acc } = req.body;
  if (!login || acc === undefined) return res.status(400).json({ error: 'Missing login or acc' });
  try {
    await updateUserAccess(login, acc);
    res.status(200).json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Update failed' });
  }
});

app.get('/projects/:login', async (req, res) => {
  try {
    const { login } = req.params;
    const user = await User.findOne({ attributes: ['access'], where: { login }, raw: true });
    const projects = await Project.findAll({
      where: user?.access > 10 ? {} : { user_login: login },
      attributes: ['id', 'project_name', 'project_url', 'createdAt', 'user_login'],
      order: [['createdAt', 'DESC']],
      raw: true,
    });
    res.json(projects);
  } catch (err) {
    res.status(500).json({ error: 'Fetch failed' });
  }
});

app.post('/users', async (req, res) => {
  try {
    const { Id, ...userData } = req.body;
    const user = await User.create(userData);
    res.status(201).json(user);
  } catch (err) {
    res.status(500).json({ error: 'Create failed' });
  }
});

// ✅ Загрузка: безопасная распаковка в /var/www/html/project/...
app.post('/upload', upload.single('file'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

  const login = sanitize(req.body.login || 'anonymous');
  const projectName = sanitize(req.body.projectName || 'default');
  const extractPath = path.join(PUBLIC_BASE, UPLOAD_DIR, login, projectName);

  fs.mkdirSync(extractPath, { recursive: true });

  console.log(`Extracting ${req.file.path} → ${extractPath}`);

  try {
    await new Promise((resolve, reject) => {
      fs.createReadStream(req.file.path)
        .pipe(unzipper.Extract({ path: extractPath }))
        .on('close', resolve)
        .on('error', err => {
          console.error('Unzip error:', err);
          reject(err);
        });
    });

    fs.unlinkSync(req.file.path);

    // ✅ Проверка: есть ли index.html?
    function findIndexHtml(dir) {
  try {
    const stack = [dir];
    while (stack.length > 0) {
      const current = stack.pop();
      const files = fs.readdirSync(current);

      for (const file of files) {
        const fullPath = path.join(current, file);
        const stat = fs.statSync(fullPath);

        if (stat.isDirectory()) {
          stack.push(fullPath);
        } else if (file.toLowerCase() === 'index.html') {
          return fullPath; // возвращаем полный путь
        }
      }
    }
    return null;
  } catch (err) {
    console.error('Error searching index.html:', err);
    return null;
  }
}

// Поиск
const foundIndexPath = findIndexHtml(extractPath);
const hasIndex = !!foundIndexPath;

// Определяем URL: если index.html в подпапке — URL должен вести туда
const projectUrl = `/project/${login}/${projectName}/` + (hasIndex
  ? path.relative(extractPath, foundIndexPath).split(path.sep).map(encodeURIComponent).join('/')
  : '');

    await Project.upsert({
      project_access: 1,
      project_name: projectName,
      project_url: projectUrl,
      user_login: login,
    });

    res.status(201).json({
      message: 'OK',
      project: { project_name: projectName, project_url: projectUrl, user_login: login }
    });

  } catch (err) {
    console.error('Extract failed:', err);
    res.status(500).json({ error: 'Extract failed', details: err.message });
  }
});

// Удаление
app.delete('/project', async (req, res) => {
  const { login: rawLogin, projectName: rawProjectName } = req.body || {};
  if (!rawLogin || !rawProjectName) return res.status(400).json({ error: 'Missing login or projectName' });

  const login = sanitize(rawLogin);
  const projectName = sanitize(rawProjectName);
  const projectPath = path.join(PUBLIC_BASE, UPLOAD_DIR, login, projectName);

  try {
    const project = await Project.findOne({
      where: { user_login: login, project_name: projectName }
    });

    if (!project) return res.status(403).json({ error: 'Not found or forbidden' });

    await Project.destroy({ where: { id: project.id } });

    if (fs.existsSync(projectPath)) {
      await fs.promises.rm(projectPath, { recursive: true, force: true });
    }

    res.status(200).json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Delete failed' });
  }
});

// --- Запуск ---
async function start() {
  try {
    fs.mkdirSync(path.join(PUBLIC_BASE, UPLOAD_DIR), { recursive: true });
    await sequelize.authenticate();
    await sequelize.sync({ alter: !useSqlite });
    if (useSqlite) {
      const login = 'dev-admin';
      if (!await User.findOne({ where: { login } })) {
        const hash = await require('bcryptjs').hash('dev-admin', 10);
        await User.findOrCreate({ where: { login }, defaults: { hash, name: 'Dev', access: 100 } });
      }
    }
    console.log(useSqlite ? `SQLite: ${sequelize.options.storage}` : 'MySQL connected');
  } catch (err) {
    console.error('❌ DB error:', err);
    process.exit(1);
  }

  const host = useSqlite ? '127.0.0.1' : '0.0.0.0';
  app.listen(PORT, host, () => {
    console.log(`API running on http://${host}:${PORT}`);
  });
}

start();

process.once('SIGINT', () => console.log('🛑 Stopping...'));
process.once('SIGTERM', () => console.log('🛑 Terminating...'));
