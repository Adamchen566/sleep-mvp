"""Compatibility entry point for the current v1.2 app design."""
import pathlib,runpy
runpy.run_path(str(pathlib.Path(__file__).with_name("content-v12.py")),run_name="__main__")
