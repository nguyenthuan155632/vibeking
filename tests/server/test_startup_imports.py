import subprocess
import sys


def test_server_start_does_not_load_the_feishu_library():
    # lark_oapi alone can add tens of seconds to the start of the server.
    code = "import sys, vibeking.server.app; print('lark_oapi' in sys.modules)"
    result = subprocess.run([sys.executable, "-c", code], capture_output=True, text=True, check=True)
    assert result.stdout.splitlines()[-1] == "False"
