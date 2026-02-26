import cors from 'cors';
import express, { NextFunction, Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import morgan from 'morgan';

import { env, isDevelopment } from './config/env.js';

// Import routes
import adminRouter from './routes/admin/index.js';
import authRouter from './routes/auth.js';
import chatbotRouter from './routes/chatbot.js';
import favoritesRouter from './routes/favorites.js';
import geocodeRouter from './routes/geocode.js';
import healthRouter from './routes/health.js';
import menuCategoriesRouter from './routes/menu-categories.js';
import notificationsRouter from './routes/notifications.js';
import offersRouter from './routes/offers.js';
import paymentsRouter from './routes/payments.js';
import reservationsRouter from './routes/reservations.js';
import restaurantsRouter from './routes/restaurants.js';
import reviewsRouter from './routes/reviews.js';
import staffRouter from './routes/staff.js';
import uploadRouter from './routes/upload.js';
import userRouter from './routes/user.js';
import verificationRouter from './routes/verification.js';
import waitlistRouter from './routes/waitlist.js';
import { observabilityMiddleware } from './services/observability.js';

// Create Express app
const app = express();

// ===========================================
// MIDDLEWARE
// ===========================================

// Observability first
app.use(observabilityMiddleware);

// Security headers
app.use(helmet());

// CORS configuration
// CORS configuration
// NOTE: We allow all origins ('*') initially to facilitate mobile app connection from various IPs.
// In a strict production environment, we should list specific domains or use a function to validate origins.
app.use(cors({
    origin: env.allowedOrigins.includes('*') ? '*' : env.allowedOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Restaurant-Id', 'Origin'],
}));

// Trust the first proxy (Render/Heroku/etc load balancers)
// This is required for correct IP rate limiting
app.set('trust proxy', 1);

// Rate limiting
const limiter = rateLimit({
    windowMs: env.rateLimitWindowMs,
    max: env.rateLimitMaxRequests,
    message: {
        success: false,
        error: 'Too many requests, please try again later.',
    },
    standardHeaders: true,
    legacyHeaders: false,
});
app.use('/api', limiter);

// Body parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Logging
app.use((req, res, next) => {
    console.log(`[GLOBAL LOG] ${req.method} ${req.url}`);
    next();
});

if (isDevelopment) {
    app.use(morgan('dev'));
} else {
    app.use(morgan('combined'));
}

// ===========================================
// ROUTES
// ===========================================

// Health check (SRE style)
app.use('/health', healthRouter);

// API routes
app.use('/api/auth', authRouter);
app.use('/api/restaurants', restaurantsRouter);
app.use('/api/reservations', reservationsRouter);
app.use('/api/offers', offersRouter);
app.use('/api/reviews', reviewsRouter);
app.use('/api/staff', staffRouter);
app.use('/api/verification', verificationRouter);
app.use('/api/geocode', geocodeRouter);
app.use('/api/admin', adminRouter);
app.use('/api/upload', uploadRouter);
app.use('/api/payments', paymentsRouter);
app.use('/api/chatbot', chatbotRouter);
// New endpoints
app.use('/api/favorites', favoritesRouter);
app.use('/api/notifications', notificationsRouter);
app.use('/api/menu-categories', menuCategoriesRouter);
app.use('/api/waitlist', waitlistRouter);
app.use('/api/user', userRouter);

// ===========================================
// ERROR HANDLING
// ===========================================

// 404 handler
app.use((req: Request, res: Response) => {
    res.status(404).json({
        success: false,
        error: 'Endpoint not found',
        path: req.originalUrl,
    });
});

// Global error handler
app.use((err: Error, req: Request, res: Response, next: NextFunction) => {
    console.error('Unhandled error:', err);

    res.status(500).json({
        success: false,
        error: isDevelopment ? err.message : 'Internal server error',
        ...(isDevelopment && { stack: err.stack }),
    });
});

// ===========================================
// START SERVER
// ===========================================

// Only start server if not in test mode
if (process.env.NODE_ENV !== 'test') {
    const server = app.listen(env.port, '0.0.0.0', () => {
        console.log('');
        console.log('🍽️  ════════════════════════════════════════════');
        console.log('');
        console.log('   MESA FELIZ API (SITTARA)');
        console.log('   Restaurant Reservation System');
        console.log('');
        console.log(`   🚀 Server running on port ${env.port}`);
        console.log(`   📍 http://localhost:${env.port}`);
        console.log(`   🌍 Environment: ${env.nodeEnv}`);
        console.log('');
        console.log('   Available endpoints:');
        console.log('   • GET  /health');
        console.log('   • GET  /api/restaurants');
        console.log('   • GET  /api/restaurants/:id');
        console.log('   • POST /api/reservations');
        console.log('   • GET  /api/reservations/my');
        console.log('');
        console.log('═════════════════════════════════════════════════');
        console.log('');
    });

    // Graceful shutdown
    process.on('SIGTERM', () => {
        console.log('SIGTERM received, shutting down gracefully...');
        server.close(() => {
            console.log('Server closed');
            process.exit(0);
        });
    });

    process.on('SIGINT', () => {
        console.log('SIGINT received, shutting down gracefully...');
        server.close(() => {
            console.log('Server closed');
            process.exit(0);
        });
    });
}

export default app;
