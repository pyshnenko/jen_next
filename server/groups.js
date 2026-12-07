const jwt = require('jsonwebtoken');
const multer = require('multer');
const { DataTypes, Op, Transaction, UniqueConstraintError } = require('sequelize');

const STUDENT = 5;
const TEACHER = 10;
const publicUserFields = ['Id', 'login', 'name', 'lastname'];
const avatarUpload = multer({ limits: { fileSize: 2 * 1024 * 1024, fields: 2, files: 1, fieldSize: 4096 } }).single('avatar');

function avatarMime(buffer) {
  if (buffer.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) return 'image/png';
  if (buffer.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex'))) return 'image/jpeg';
  if (buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}

function readGroupForm(req) {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const description = typeof req.body?.description === 'string' ? req.body.description.trim() : '';
  if (!name || name.length > 100) return { error: 'Введите название группы длиной от 1 до 100 символов.' };
  if (description.length > 300) return { error: 'Краткое описание должно быть не длиннее 300 символов.' };
  if (!req.file) return { name, profile: { description } };

  const mime = avatarMime(req.file.buffer);
  if (!mime) return { error: 'Загрузите изображение в формате JPG, PNG или WebP.' };
  return { name, profile: { description, avatar: req.file.buffer, avatarMime: mime } };
}

function registerGroups(app, sequelize, User) {
  const Group = sequelize.define('Group', {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    name: { type: DataTypes.STRING(100), allowNull: false },
  }, { tableName: 'study_groups', timestamps: false });

  const Membership = sequelize.define('GroupMembership', {
    userId: { type: DataTypes.INTEGER, primaryKey: true },
    groupId: { type: DataTypes.INTEGER, allowNull: false },
  }, { tableName: 'study_group_members', timestamps: false, indexes: [{ fields: ['groupId'] }] });

  const Profile = sequelize.define('GroupProfile', {
    groupId: { type: DataTypes.INTEGER, primaryKey: true },
    description: { type: DataTypes.STRING(300), allowNull: false, defaultValue: '' },
    avatar: { type: DataTypes.BLOB('medium') },
    avatarMime: { type: DataTypes.STRING(32) },
  }, { tableName: 'study_group_profiles' });

  const Assignment = sequelize.define('GroupAssignment', {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    groupId: { type: DataTypes.INTEGER, allowNull: false },
    title: { type: DataTypes.STRING(120), allowNull: false },
    description: { type: DataTypes.TEXT, allowNull: false },
  }, { tableName: 'study_group_assignments', indexes: [{ fields: ['groupId'] }] });

  Group.hasMany(Membership, { as: 'memberships', foreignKey: 'groupId', onDelete: 'CASCADE' });
  Membership.belongsTo(User, { as: 'user', foreignKey: 'userId', onDelete: 'CASCADE' });
  Group.hasOne(Profile, { as: 'profile', foreignKey: 'groupId', onDelete: 'CASCADE' });
  Group.hasMany(Assignment, { as: 'assignments', foreignKey: 'groupId', onDelete: 'CASCADE' });

  const profileInclude = { model: Profile, as: 'profile', attributes: ['description', 'avatarMime', 'updatedAt'] };
  const membershipInclude = {
    model: Membership,
    as: 'memberships',
    include: [{ model: User, as: 'user', attributes: publicUserFields }],
  };
  const transactionOptions = sequelize.getDialect() === 'sqlite' ? { type: Transaction.TYPES.IMMEDIATE } : {};

  function summarize({ id, name, profile }) {
    return {
      id,
      name,
      description: profile?.description ?? '',
      avatarVersion: profile?.avatarMime ? profile.updatedAt.toISOString() : null,
    };
  }

  async function loadGroup(id) {
    const group = await Group.findByPk(id, {
      include: [profileInclude, membershipInclude, {
        model: Assignment,
        as: 'assignments',
        separate: true,
        attributes: ['id', 'title', 'description'],
        order: [['id', 'DESC']],
      }],
    });
    if (!group) return null;
    return { ...summarize(group), members: group.memberships.map(({ user }) => user), assignments: group.assignments };
  }

  async function loadAvailableUsers() {
    const memberships = await Membership.findAll({ attributes: ['userId'] });
    return User.findAll({
      where: { access: { [Op.gte]: STUDENT }, Id: { [Op.notIn]: memberships.map(({ userId }) => userId) } },
      attributes: publicUserFields,
      order: [['login', 'ASC']],
    });
  }

  async function authenticate(req, res, next) {
    const token = req.headers.cookie?.match(/(?:^|;\s*)token=([^;]+)/)?.[1];
    let identity;
    try {
      identity = jwt.verify(token, process.env.JWT_SECRET || 'dev_jwt_secret');
    } catch {
      return res.status(401).json({ error: 'Войдите в личный кабинет.' });
    }

    if (!Number.isSafeInteger(identity?.Id) || typeof identity.login !== 'string') {
      return res.status(401).json({ error: 'Войдите в личный кабинет.' });
    }

    const user = await User.findOne({
      where: { Id: identity.Id, login: identity.login },
      attributes: ['Id', 'access'],
    });
    if (!user) return res.status(401).json({ error: 'Войдите в личный кабинет.' });
    res.locals.groupUser = user;
    next();
  }

  function requireTeacher(_req, res, next) {
    if (res.locals.groupUser.access < TEACHER) {
      return res.status(403).json({ error: 'Управлять группами могут только преподаватели и выше.' });
    }
    next();
  }

  async function requireGroupView(req, res, next) {
    const user = res.locals.groupUser;
    if (user.access >= TEACHER) return next();
    if (user.access === STUDENT) {
      const membership = await Membership.findByPk(user.Id);
      if (membership?.groupId === req.groupId) return next();
    }
    res.status(403).json({ error: 'У вас нет доступа к этой группе.' });
  }

  const router = require('express').Router();
  router.use(authenticate);
  router.param('groupId', (req, res, next, value) => {
    const groupId = Number(value);
    if (!/^\d+$/.test(value) || !Number.isSafeInteger(groupId) || groupId < 1) {
      return res.status(400).json({ error: 'Некорректный номер группы.' });
    }
    req.groupId = groupId;
    next();
  });
  router.get('/', async (_req, res) => {
    const user = res.locals.groupUser;
    if (user.access === STUDENT) {
      const membership = await Membership.findByPk(user.Id);
      const group = membership && await loadGroup(membership.groupId);
      return res.json({ view: 'student', group });
    }
    if (user.access < TEACHER) {
      return res.status(403).json({ error: 'Группы недоступны для вашей роли.' });
    }

    const groups = await Group.findAll({ include: [profileInclude], order: [['name', 'ASC'], ['id', 'ASC']] });
    res.json({ view: 'management', groups: groups.map(summarize) });
  });

  router.post('/', requireTeacher, avatarUpload, async (req, res) => {
    const { name, profile, error } = readGroupForm(req);
    if (error) return res.status(400).json({ error });

    const id = await sequelize.transaction(transactionOptions, async (transaction) => {
      const group = await Group.create({ name }, { transaction });
      await Profile.create({ groupId: group.id, ...profile }, { transaction });
      return group.id;
    });
    res.status(201).json({ id });
  });

  router.get('/:groupId', requireGroupView, async (req, res) => {
    const group = await loadGroup(req.groupId);
    if (!group) return res.status(404).json({ error: 'Группа не найдена.' });
    const canManage = res.locals.groupUser.access >= TEACHER;
    res.json({ group, canManage, availableUsers: canManage ? await loadAvailableUsers() : [] });
  });

  router.get('/:groupId/avatar', requireGroupView, async (req, res) => {
    const profile = await Profile.findByPk(req.groupId, { attributes: ['avatar', 'avatarMime'] });
    if (!profile?.avatar) return res.status(404).end();
    res.set({ 'Content-Type': profile.avatarMime, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, no-store' });
    res.send(profile.avatar);
  });

  router.patch('/:groupId', requireTeacher, avatarUpload, async (req, res) => {
    const { name, profile, error } = readGroupForm(req);
    if (error) return res.status(400).json({ error });

    const updated = await sequelize.transaction(transactionOptions, async (transaction) => {
      const group = await Group.findByPk(req.groupId, { transaction, lock: transaction.LOCK.UPDATE });
      if (!group) return false;
      await group.update({ name }, { transaction });
      const previous = await Profile.findByPk(group.id, { transaction, attributes: ['groupId', 'description', 'avatarMime', 'updatedAt'] });
      if (previous) await previous.update(profile, { transaction });
      else await Profile.create({ groupId: group.id, ...profile }, { transaction });
      return true;
    });
    if (!updated) return res.status(404).json({ error: 'Группа не найдена.' });
    res.status(204).end();
  });

  router.delete('/:groupId', requireTeacher, async (req, res) => {
    const deleted = await Group.destroy({ where: { id: req.groupId } });
    if (!deleted) return res.status(404).json({ error: 'Группа не найдена.' });
    res.status(204).end();
  });

  router.post('/:groupId/assignments', requireTeacher, async (req, res) => {
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const description = typeof req.body?.description === 'string' ? req.body.description.trim() : '';
    if (!title || title.length > 120 || description.length > 3000) {
      return res.status(400).json({ error: 'Укажите название до 120 символов и описание до 3000 символов.' });
    }

    const assignment = await sequelize.transaction(transactionOptions, async (transaction) => {
      const group = await Group.findByPk(req.groupId, { transaction, lock: transaction.LOCK.UPDATE });
      if (!group) return null;
      return Assignment.create({ groupId: group.id, title, description }, { transaction });
    });
    if (!assignment) return res.status(404).json({ error: 'Группа не найдена.' });
    res.status(201).json({ id: assignment.id, title, description });
  });

  router.put('/', requireTeacher, async (req, res) => {
    const { groupId, userId } = req.body || {};
    if (!Number.isSafeInteger(groupId) || groupId < 1 || !Number.isSafeInteger(userId) || userId < 1) {
      return res.status(400).json({ error: 'Укажите группу и пользователя.' });
    }

    try {
      const outcome = await sequelize.transaction(transactionOptions, async (transaction) => {
        const group = await Group.findByPk(groupId, { transaction, lock: transaction.LOCK.UPDATE });
        const user = await User.findByPk(userId, { transaction, lock: transaction.LOCK.UPDATE });
        if (!group || !user) return { status: 404, error: 'Группа или пользователь не найдены.' };
        if (user.access < STUDENT) return { status: 403, error: 'Абитуриентов нельзя добавлять в группу.' };

        const membership = await Membership.findByPk(userId, { transaction });
        if (membership?.groupId === groupId) return null;
        if (membership) return { status: 409, error: 'Пользователь уже состоит в другой группе.' };
        await Membership.create({ groupId, userId }, { transaction });
        return null;
      });
      if (outcome) return res.status(outcome.status).json({ error: outcome.error });
      return res.status(204).end();
    } catch (error) {
      if (error instanceof UniqueConstraintError) {
        return res.status(409).json({ error: 'Пользователь уже добавлен в группу.' });
      }
      throw error;
    }
  });

  router.delete('/', requireTeacher, async (req, res) => {
    const { groupId, userId } = req.body || {};
    if (!Number.isSafeInteger(groupId) || groupId < 1 || !Number.isSafeInteger(userId) || userId < 1) {
      return res.status(400).json({ error: 'Укажите группу и пользователя.' });
    }

    await Membership.destroy({ where: { groupId, userId } });
    res.status(204).end();
  });

  router.use((error, _req, res, _next) => {
    if (error instanceof multer.MulterError) {
      return res.status(400).json({ error: 'Загрузите одно изображение до 2 МБ.' });
    }
    console.error('Groups API error:', error);
    res.status(500).json({ error: 'Не удалось сохранить или загрузить группы.' });
  });
  app.use('/groups', router);

  return async function updateUserAccess(login, access) {
    await sequelize.transaction(transactionOptions, async (transaction) => {
      await User.update({ access }, { where: { login }, transaction });
      const applicants = await User.findAll({
        where: { login, access: { [Op.lt]: STUDENT } },
        attributes: ['Id'],
        transaction,
      });
      if (applicants.length) {
        await Membership.destroy({ where: { userId: applicants.map(({ Id }) => Id) }, transaction });
      }
    });
  };
}

module.exports = registerGroups;
