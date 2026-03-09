#!/bin/bash
#
# make_proxy.sh - Creates lightweight proxy/review versions of video files
# Usage: ./make_proxy.sh [file1] [file2] ... or drag-and-drop files onto the script
#
# Output: Each source video gets a proxy in a "proxy" subfolder
#         Format: originalname_proxy.mp4
#

set -e

# -----------------------------------------------------------------------------
# Check that FFmpeg is installed
# -----------------------------------------------------------------------------
if ! command -v ffmpeg &> /dev/null; then
    echo "ERROR: FFmpeg is not installed."
    echo ""
    echo "Install FFmpeg on macOS:"
    echo "  1. Install Homebrew if needed: https://brew.sh"
    echo "  2. Run: brew install ffmpeg"
    echo ""
    exit 1
fi

# -----------------------------------------------------------------------------
# If no arguments, show usage
# -----------------------------------------------------------------------------
if [ $# -eq 0 ]; then
    echo "Usage: $0 <video_file1> [video_file2] ..."
    echo ""
    echo "Creates proxy versions of video files in a 'proxy' subfolder."
    echo "Output format: originalname_proxy.mp4"
    echo ""
    echo "Examples:"
    echo "  $0 MyVideo.mp4"
    echo "  $0 \"Video With Spaces.mp4\""
    echo "  $0 clip1.mov clip2.mov clip3.mp4"
    exit 0
fi

# -----------------------------------------------------------------------------
# Process each input file
# -----------------------------------------------------------------------------
for input_path in "$@"; do
    # Resolve to absolute path so script works from any working directory
    # (handles drag-and-drop and relative paths)
    if [[ "$input_path" == /* ]]; then
        abs_input="$input_path"
    else
        abs_input="$(cd "$(dirname "$input_path")" && pwd)/$(basename "$input_path")"
    fi

    # Skip if file doesn't exist
    if [ ! -f "$abs_input" ]; then
        echo "SKIP (not found): $abs_input"
        continue
    fi

    # Get directory and filename (without extension)
    dir="$(dirname "$abs_input")"
    base="$(basename "$abs_input" | sed 's/\.[^.]*$//')"
    ext="$(echo "$abs_input" | rev | cut -d. -f1 | rev)"

    # Output directory: "proxy" subfolder next to source
    proxy_dir="${dir}/proxy"
    output_file="${proxy_dir}/${base}_proxy.mp4"

    # Create proxy folder if it doesn't exist
    mkdir -p "$proxy_dir"

    echo "Creating proxy: $output_file"
    echo "  Source: $abs_input"

    # FFmpeg settings for lightweight review/proxy:
    # - scale=960:-2  : width 960px, height auto (divisible by 2 for H.264)
    # - fps=24        : 24 fps for smaller file
    # - libx264       : H.264 video codec
    # - preset veryfast: fast encoding, good compression
    # - crf 30        : quality (higher = smaller file, 30 is good for proxies)
    # - aac 64k       : AAC audio at 64 kbps
    # - movflags +faststart: move metadata to start for quick web playback
    ffmpeg -y -i "$abs_input" \
        -vf "scale=960:-2,fps=24" \
        -c:v libx264 \
        -preset veryfast \
        -crf 30 \
        -c:a aac \
        -b:a 64k \
        -movflags +faststart \
        "$output_file"

    echo "  Done."
    echo ""
done

echo "All proxies created."
