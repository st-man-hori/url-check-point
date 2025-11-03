#!/bin/bash

# 簡易的なアイコン作成（ImageMagickが必要）
# SVGから各サイズのPNGを生成

cd "$(dirname "$0")/public/icons"

# SVGをベースに各サイズのPNGを生成
# ImageMagickがインストールされている場合
if command -v convert &> /dev/null; then
    convert -background none icon.svg -resize 16x16 icon16.png
    convert -background none icon.svg -resize 48x48 icon48.png
    convert -background none icon.svg -resize 128x128 icon128.png
    echo "アイコンを生成しました"
else
    # ImageMagickがない場合はシンボリックリンクで対応（開発用）
    echo "ImageMagickがインストールされていません。"
    echo "手動でicon16.png, icon48.png, icon128.pngを作成してください。"
    echo "または、以下のコマンドでImageMagickをインストールしてください："
    echo "  sudo apt-get install imagemagick  # Debian/Ubuntu"
    echo "  brew install imagemagick          # macOS"
fi
