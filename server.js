const express = require('express');
const session = require('express-session');
const pgSession = require('connect-pg-simple')(session);
const path = require('path');
const db = require('./data/db');
const authRoutes = require('./routes/authRoutes');
const labsRoutes = require('./routes/labsRoutes');

const sessionSecret = process.env.SESSION_SECRET;
if (!sessionSecret || typeof sessionSecret !== 'string' || !sessionSecret.trim()) {
  console.error('Configuration error: SESSION_SECRET is missing or invalid.');
  process.exit(1);
}

const app = express();
app.disable('x-powered-by');
app.use((req,res,next)=>{
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
  res.setHeader('Cache-Control','no-store');
  next();
});

if (process.env.NODE_ENV === 'production' || process.env.CODESPACES === 'true' || process.env.PUBLIC_URL?.startsWith('https://')) {
  app.set('trust proxy', 1);
}

app.use(express.json({ limit: '32kb' }));
app.use(express.urlencoded({ extended: false, limit: '32kb' }));

const sessionStore = new pgSession({ pool: db.pool, tableName: 'session', createTableIfMissing: false });
app.locals.sessionStore = sessionStore;

app.use(
  session({
    store: sessionStore,
    secret: sessionSecret,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV !== 'test' && (process.env.NODE_ENV === 'production' || process.env.CODESPACES === 'true' || process.env.PUBLIC_URL?.startsWith('https://')),
      maxAge: 24 * 60 * 60 * 1000
    }
  })
);

// Serve only public static assets (CSS, JS), NOT HTML views
app.use(async (req,res,next)=>{
  try {
    if(req.session.user){
      const current=await require('./data/usersData').findUserById(req.session.user.id);
      if(current) req.session.user=current; else delete req.session.user;
    }
    next();
  } catch(e){next(e);}
});
app.get('/health', async(req,res)=>{try{await db.query('SELECT 1');res.json({status:'ok'});}catch{res.status(503).json({error:'Database unavailable'});}});
app.use('/static', express.static(path.join(__dirname, 'public')));

// Mount routes
app.use(authRoutes);
app.use(labsRoutes);
app.use(require('./routes/bookingRoutes'));
app.use(require('./routes/googleRoutes'));
const { verify } = require('./routes/csrf');
const recommend = require('./services/labRecommendation').createRecommendation(require('./data/labsData'));
app.post('/api/recommendations', verify, async (req,res) => res.json(await recommend(req.session.user,req.body?.description)));
const mcp = require('./services/mcpService').createMcpService(require('./data/mcpData'), require('./services/bookingService').createBookingService(require('./data/bookingData')));
app.post('/api/mcp-token', verify, async(req,res) => res.json({token:await mcp.issue(req.session.user,req.sessionID),expiresIn:3600}));
app.get('/api/me', (req, res) => req.session.user ? res.json(req.session.user) : res.status(401).json({error: 'Unauthorized'}));

const ALLOWED_MESSAGES = new Set([
  'Invalid email or password',
  'Unauthorized',
  'Invalid or missing CSRF token',
  'Forbidden',
  'Not found',
  'Only future bookings can be cancelled',
  'This slot is already booked'
]);

// Global error handler
app.use((err, req, res, next) => {
  const status = err.status || 500;
  let message = 'Internal server error';
  if (status !== 500 && (err.expose || ALLOWED_MESSAGES.has(err.message))) {
    message = err.message;
  }
  res.status(status).json({ error: message });
});

const PORT = process.env.PORT || 3000;
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Server listening on port ${PORT}`);
  });
}

module.exports = app;
