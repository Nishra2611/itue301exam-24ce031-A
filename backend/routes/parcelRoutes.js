const router = require('express').Router();
const c = require('../controllers/parcelController');
const authGuard = require('../middleware/authGuard');
const authorize = require('../middleware/authorize');
const validateParcel = require('../middleware/validateParcel');

router.get('/track/:trackingId', c.track); // public
router.get('/my', authGuard, authorize('customer'), c.myParcels);
router.get('/', authGuard, authorize('agent'), c.allParcels);
router.post('/', authGuard, authorize('customer'), validateParcel, c.bookParcel);
router.patch('/:id/cancel', authGuard, c.cancelParcel); // ownership enforced in controller (403)
router.patch('/:id/status', authGuard, authorize('agent'), c.advanceStatus);
module.exports = router;
