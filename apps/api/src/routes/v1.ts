/**
 * API v1 Routes with Repository Pattern
 *
 * This module sets up the new repository-based API routes
 * These routes use:
 * - Repository pattern for data access
 * - Service layer for business logic
 * - Validation middleware (Zod)
 * - Authentication middleware (Supabase JWT)
 * - RLS enforcement via user-scoped Supabase clients
 */

import { Router } from 'express';
import { supabaseAdmin } from '../config/supabase.js';
import { createAuthMiddleware } from '../middleware/auth.middleware.js';
import { createStockRouter } from './stock.routes.js';
import { createMenusRouter } from './menus.routes.js';
import { createNutritionProfileRouter } from './settings.nutrition.routes.js';
import { createRecipeScanRouter } from './recipes.scan.js';
import {
  createRecipesRouter,
  createUsersRouter,
  createReceiptsRouter,
  createRecommendationsRouter,
  createSettingsPrivacyRouter
} from './index.js';

const v1Router = Router();

// Create auth middleware with admin client for JWT validation
// The middleware will create user-scoped clients with RLS enforcement
const authMiddleware = createAuthMiddleware(supabaseAdmin);

// Mount repository-based routes with authentication
// NOTE: Routes will receive req.supabaseClient (user-scoped, RLS-enforced)
// NOT the admin client passed here (only used for router factory)
v1Router.use('/stock', authMiddleware, createStockRouter());
// V11-01 E1: the review of a week's shopping.
v1Router.use('/menus', authMiddleware, createMenusRouter(supabaseAdmin));
// V11-06 S3: the photo of a recipe page read into a draft for the form (mounted before /recipes).
v1Router.use('/recipes/scan', authMiddleware, createRecipeScanRouter());
v1Router.use('/recipes', authMiddleware, createRecipesRouter(supabaseAdmin));
v1Router.use('/users', authMiddleware, createUsersRouter(supabaseAdmin));
v1Router.use('/receipts', authMiddleware, createReceiptsRouter(supabaseAdmin));
// PRP-234 PR3 — moteur PRP-226 exposé en HTTP pour le dashboard Today.
v1Router.use('/recommendations', authMiddleware, createRecommendationsRouter(supabaseAdmin));
// PRP-235 PR5 — privacy settings + export + delete-request, user-scoped.
v1Router.use('/settings', authMiddleware, createSettingsPrivacyRouter(supabaseAdmin));
v1Router.use('/settings/nutrition-profile', authMiddleware, createNutritionProfileRouter());

export { v1Router };
