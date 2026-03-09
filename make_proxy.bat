@echo off
setlocal EnableDelayedExpansion
REM
REM make_proxy.bat - Creates lightweight proxy/review versions of video files
REM Usage: make_proxy.bat [file1] [file2] ... or drag-and-drop files onto the script
REM
REM Output: Each source video gets a proxy in a "proxy" subfolder
REM         Format: originalname_proxy.mp4
REM

REM -----------------------------------------------------------------------------
REM Check that FFmpeg is installed
REM -----------------------------------------------------------------------------
where ffmpeg >nul 2>&1
if %ERRORLEVEL% neq 0 (
    echo ERROR: FFmpeg is not installed.
    echo.
    echo Install FFmpeg on Windows:
    echo   1. Download from: https://ffmpeg.org/download.html
    echo   2. Or use winget: winget install FFmpeg
    echo   3. Or use Chocolatey: choco install ffmpeg
    echo   4. Add FFmpeg bin folder to your PATH
    echo.
    exit /b 1
)

REM -----------------------------------------------------------------------------
REM If no arguments, show usage
REM -----------------------------------------------------------------------------
if "%~1"=="" (
    echo Usage: %~nx0 ^<video_file1^> [video_file2] ...
    echo.
    echo Creates proxy versions of video files in a 'proxy' subfolder.
    echo Output format: originalname_proxy.mp4
    echo.
    echo Examples:
    echo   %~nx0 MyVideo.mp4
    echo   %~nx0 "Video With Spaces.mp4"
    echo   %~nx0 clip1.mov clip2.mov clip3.mp4
    exit /b 0
)

REM -----------------------------------------------------------------------------
REM Process each input file
REM -----------------------------------------------------------------------------
:loop
if "%~1"=="" goto :done

REM Get full path (handles quoted paths with spaces and drag-and-drop)
set "input_path=%~1"

REM Skip if file doesn't exist
if not exist "!input_path!" (
    echo SKIP ^(not found^): !input_path!
    shift
    goto loop
)

REM Get directory and filename without extension
for %%F in ("!input_path!") do (
    set "dir=%%~dpF"
    set "base=%%~nF"
)
REM Remove trailing backslash from dir for cleaner path handling
set "dir=%dir:~0,-1%"

REM Output directory: "proxy" subfolder next to source
set "proxy_dir=%dir%\proxy"
set "output_file=%proxy_dir%\%base%_proxy.mp4"

REM Create proxy folder if it doesn't exist
if not exist "!proxy_dir!" mkdir "!proxy_dir!"

echo Creating proxy: !output_file!
echo   Source: !input_path!

REM FFmpeg settings for lightweight review/proxy:
REM - scale=960:-2  : width 960px, height auto (divisible by 2 for H.264)
REM - fps=24        : 24 fps for smaller file
REM - libx264       : H.264 video codec
REM - preset veryfast: fast encoding, good compression
REM - crf 30        : quality (higher = smaller file, 30 is good for proxies)
REM - aac 64k       : AAC audio at 64 kbps
REM - movflags +faststart: move metadata to start for quick web playback
ffmpeg -y -i "!input_path!" -vf "scale=960:-2,fps=24" -c:v libx264 -preset veryfast -crf 30 -c:a aac -b:a 64k -movflags +faststart "!output_file!"

echo   Done.
echo.

shift
goto loop

:done
echo All proxies created.
endlocal
