import importlib.util
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

MODULE = Path(__file__).resolve().parents[1] / "py_modules" / "retro_achievements.py"
spec = importlib.util.spec_from_file_location("retro_achievements", MODULE)
retro = importlib.util.module_from_spec(spec)
spec.loader.exec_module(retro)


class RetroAccounts(unittest.TestCase):
    def test_separate_accounts_and_safe_identity_response(self):
        with tempfile.TemporaryDirectory() as root, patch.object(retro, "request", return_value={"Results":[]}) as api:
            owner, other = "76561198000000001", "76561198000000002"
            retro.connect(root, owner, "test-player", "test-key-123".replace("-", ""))
            self.assertEqual(retro.query(root, owner, "identity", 0), "test-player")
            self.assertIsNone(retro.query(root, other, "identity", 0))
            retro.query(root, owner, "game", 23)
            self.assertEqual(api.call_args.args[1]["g"], 23)
            retro.query(root, owner, "disconnect", 0)
            self.assertIsNone(retro.query(root, owner, "identity", 0))
    def test_rejected_credentials_do_not_replace_existing_connection(self):
        with tempfile.TemporaryDirectory() as root:
            owner = "76561198000000001"
            with patch.object(retro,"request",return_value={"Results":[]}):
                retro.connect(root,owner,"first","example123")
            with patch.object(retro,"request",return_value={}):
                with self.assertRaises(ValueError):
                    retro.connect(root,owner,"other","example456")
            self.assertEqual(retro.query(root,owner,"identity",0),"first")
