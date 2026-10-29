"""Current UI regression entry point; earlier screenshots remain in the stage evidence."""
from pathlib import Path
import runpy
runpy.run_path(str(Path(__file__).with_name('minimal.py')), run_name='__main__')
