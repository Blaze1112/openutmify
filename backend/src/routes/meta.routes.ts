import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import * as m from '../controllers/meta.controller';

const router = Router();
router.get('/oauth/callback', m.oauthCallback);
router.get('/cron/sync', m.cronSync);

router.use(authenticate);
router.get('/config', m.config);
router.get('/oauth/url', m.oauthUrl);
router.post('/token', m.connectToken);
router.get('/connections', m.listConnections);
router.delete('/connections/:id', m.deleteConnection);
router.get('/connections/:id/adaccounts', m.remoteAccounts);
router.post('/connections/:id/import', m.importAccounts);
router.post('/accounts/:id/sync', m.syncOne);
router.post('/sync-stale', m.syncStale);
export default router;
