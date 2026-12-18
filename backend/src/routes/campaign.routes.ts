import { Router } from 'express';
import {
  listCampaigns, getCampaign, createCampaign, updateCampaignStatus, updateCampaignBudget,
  upsertMetric, listAdAccounts, createAdAccount, deleteAdAccount, listAdSets,
} from '../controllers/campaign.controller';
import { authenticate } from '../middleware/auth';

const router = Router();
router.use(authenticate);

router.get('/accounts', listAdAccounts);
router.post('/accounts', createAdAccount);
router.delete('/accounts/:id', deleteAdAccount);
router.get('/', listCampaigns);
router.post('/', createCampaign);
router.get('/:id', getCampaign);
router.patch('/:id/status', updateCampaignStatus);
router.patch('/:id/budget', updateCampaignBudget);
router.put('/:id/metrics', upsertMetric);
router.get('/:id/adsets', listAdSets);

export default router;
