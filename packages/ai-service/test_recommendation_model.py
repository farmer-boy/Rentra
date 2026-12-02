import tempfile
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path
from unittest.mock import patch

from fastapi import HTTPException
from app import recommendation_model as ml


def features(value: float) -> ml.FeatureVector:
    values = {name: 0.0 for name in ml.FEATURE_NAMES}
    values['city_match'] = value
    values['budget_match'] = value
    return ml.FeatureVector(**values)


class RecommendationModelTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.path = Path(self.temp.name) / 'model.joblib'
        self.path_patch = patch.object(ml, 'MODEL_PATH', self.path)
        self.path_patch.start()
        self.bundle_patch = patch.object(ml, 'model_bundle', None)
        self.bundle_patch.start()

    def tearDown(self):
        self.bundle_patch.stop()
        self.path_patch.stop()
        self.temp.cleanup()

    def test_insufficient_rows_do_not_train_or_write_artifact(self):
        request = ml.TrainingRequest(
            examples=[ml.TrainingExample(batch_id='batch-1', occurred_at=datetime.now(timezone.utc), features=features(1), label=1, sample_weight=1, relevance=1)],
            unique_users=1,
            dataset_created_at=datetime.now(timezone.utc),
        )
        result = ml.train_model(request)
        self.assertEqual(result['status'], 'INSUFFICIENT_DATA')
        self.assertFalse(self.path.exists())

    def test_internal_routes_require_the_shared_service_token(self):
        with patch.dict('os.environ', {'RENTRA_AI_INTERNAL_TOKEN': 'expected'}):
            with self.assertRaises(HTTPException) as missing:
                ml._internal_auth(None)
            self.assertEqual(missing.exception.status_code, 401)
            with self.assertRaises(HTTPException) as invalid:
                ml._internal_auth('wrong')
            self.assertEqual(invalid.exception.status_code, 401)
            self.assertIsNone(ml._internal_auth('expected'))

    def test_temporal_training_and_ranking(self):
        rows = []
        start = datetime(2026, 1, 1, tzinfo=timezone.utc)
        for batch in range(12):
            for label in (0, 1):
                for _ in range(5):
                    rows.append(ml.TrainingExample(batch_id=f'batch-{batch}', occurred_at=start + timedelta(days=batch), features=features(float(label)), label=label, sample_weight=1, relevance=label, baseline_score=float(label * 100)))
        request = ml.TrainingRequest(examples=rows, unique_users=10, dataset_created_at=start)
        result = ml.train_model(request)
        self.assertEqual(result['status'], 'TRAINED')
        self.assertFalse(result['accuracyClaimed'])
        ranked = ml.rank_recommendations(ml.RankingRequest(items=[
            ml.RankingCandidate(index=0, features=features(0)),
            ml.RankingCandidate(index=1, features=features(1)),
        ]))
        self.assertEqual(ranked['items'][0]['index'], 1)
        self.assertTrue(self.path.exists())


if __name__ == '__main__':
    unittest.main()
