from pathlib import Path
import json,sys,tempfile,unittest
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"py_modules"))
import gaming_mode_guard as guard
from gaming_mode import GamingMode

class RecoveryTests(unittest.TestCase):
    def setUp(self):
        folder=tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root=Path(folder.name)
        self.record=dict(state="Activating",original="original",applied="old",pending="new")

    def test_interrupted_write(self):
        with patch.object(guard,"current",return_value="new"),patch.object(guard,"select") as select:
            guard.restore(self.root,self.record)
            select.assert_called_once_with("original")
        self.assertEqual(self.record["state"],"Disabled")

    def test_external_change_preserved(self):
        with patch.object(guard,"current",return_value="external"),patch.object(guard,"select") as select:
            guard.restore(self.root,self.record)
            select.assert_not_called()
        self.assertIn("outside",self.record["restoration"])

    def test_failed_restore_remains_retryable(self):
        with patch.object(guard,"current",return_value="old"),patch.object(guard,"select",side_effect=OSError("offline")):
            guard.restore(self.root,self.record)
        self.assertEqual(self.record["state"],"Recovery required")
        with patch.object(guard,"current",return_value="original"):
            guard.recover(self.root)
        self.assertEqual(guard.read(self.root/"session.json")["state"],"Disabled")

    def test_stable_denied_before_writes(self):
        (self.root/"platform-target.json").write_text(json.dumps({"steamChannel":"stable"}))
        service=GamingMode(self.root,self.root)
        with self.assertRaises(RuntimeError):service.snapshot()
        self.assertFalse(service.folder.exists())

if __name__=="__main__":unittest.main()
