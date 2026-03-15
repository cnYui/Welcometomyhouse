const sharp = require('sharp');
const path = require('path');
const fs = require('fs');

/**
 * 本地图片处理 - 添加电影感滤镜和字幕
 * 使用sharp库实现,无需C++编译环境
 */
async function generateMoviePosterLocal(imageLocalPath, styleAnalysis, subtitles) {
    try {
        console.log('🎨 使用本地图片处理引擎(Sharp)...');

        // 读取原始图片信息
        const metadata = await sharp(imageLocalPath).metadata();
        const { width, height } = metadata;

        // 处理图片
        let processedImage = sharp(imageLocalPath);

        // 1. 应用电影感滤镜（根据影视风格动态调整）
        processedImage = applyMovieFilter(processedImage, styleAnalysis);

        // 2. 创建"拉伸式字幕图"效果 - 图片底部垂直拉伸
        const extendHeight = Math.floor(height * 0.35); // 字幕区域高度
        
        console.log('🎨 创建拉伸式字幕背景（图片延伸效果）...');
        
        // 提取图片底部极薄的一条（5px），用于垂直拉伸
        const stripHeight = 5;
        const bottomThinStrip = await sharp(imageLocalPath)
            .extract({ 
                left: 0, 
                top: height - stripHeight, 
                width: width, 
                height: stripHeight 
            })
            .toBuffer();
        
        // 垂直拉伸这一条，创建条带效果（类似参考图片）
        const stretchedBg = await sharp(bottomThinStrip)
            .resize(width, extendHeight, { 
                fit: 'fill',           // 拉伸填充
                kernel: 'nearest'      // 保持条带感，不模糊
            })
            // 完全不调整亮度，保持原始图片色彩
            .toBuffer();

        // 扩展图片底部
        processedImage = processedImage.extend({
            bottom: extendHeight,
            background: { r: 0, g: 0, b: 0, alpha: 1 }
        });

        // 合成拉伸背景（图片延伸效果）
        processedImage = processedImage.composite([{
            input: stretchedBg,
            gravity: 'south',
            blend: 'over'
        }]);

        // 完全不添加黑色遮罩，让图片延伸效果完全可见
        // 字幕有粗黑色描边（stroke-width: 3px），在任何背景上都清晰
        
        console.log('✅ 拉伸式字幕背景创建完成（图片垂直延伸，无遮罩）');

        // 3. 创建字幕SVG（移除标点，最多8行）
        const subtitleSVG = createSubtitleSVG(width, height, subtitles);

        // 4. 合成字幕
        processedImage = processedImage.composite([{
            input: Buffer.from(subtitleSVG),
            gravity: 'south'
        }]);

        // 5. 输出处理后的图片
        const buffer = await processedImage
            .jpeg({ quality: 95 })
            .toBuffer();

        console.log('✅ 本地图片处理完成');
        return buffer;
    } catch (error) {
        console.error('❌ 本地图片处理失败:', error.message);
        throw new Error('图片处理失败: ' + error.message);
    }
}

/**
 * 应用电影感滤镜（根据影视风格动态调整）
 */
function applyMovieFilter(image, styleAnalysis) {
    const colorTone = styleAnalysis.color_tone || '';
    const colorRGB = styleAnalysis.color_rgb || null;
    
    console.log(`🎨 应用滤镜 - 色调: ${colorTone}`);

    // 如果AI提供了具体的RGB值，使用该色调
    if (colorRGB && Array.isArray(colorRGB) && colorRGB.length === 3) {
        console.log(`  使用AI建议的RGB色调: [${colorRGB.join(',')}]`);
        return image
            .modulate({
                brightness: 1.0,
                saturation: 1.3,
            })
            .linear(1.2, -(128 * 0.15))
            .sharpen({ sigma: 1.5 })
            .tint({ r: colorRGB[0], g: colorRGB[1], b: colorRGB[2] });
    }

    // 根据色调描述选择滤镜
    if (colorTone.includes('水墨') || colorTone.includes('墨绿') || colorTone.includes('青绿')) {
        // 水墨风格（如《长安三万里》）
        console.log('  应用水墨风格滤镜');
        return image
            .modulate({
                brightness: 1.05,
                saturation: 0.8,  // 降低饱和度
            })
            .linear(1.15, -(128 * 0.1))
            .sharpen({ sigma: 1.0 })
            .tint({ r: 200, g: 220, b: 200 }); // 青绿色调
    } else if (colorTone.includes('暖') || colorTone.includes('橙') || colorTone.includes('黄') || colorTone.includes('复古')) {
        // 暖色调电影感
        console.log('  应用暖色调滤镜');
        return image
            .modulate({
                brightness: 1.1,
                saturation: 1.3,
                hue: 15
            })
            .linear(1.2, -(128 * 0.15))
            .sharpen({ sigma: 1.5 })
            .tint({ r: 255, g: 220, b: 180 });
    } else if (colorTone.includes('冷') || colorTone.includes('蓝') || colorTone.includes('紫')) {
        // 冷色调电影感
        console.log('  应用冷色调滤镜');
        return image
            .modulate({
                brightness: 0.95,
                saturation: 1.2,
                hue: -15
            })
            .linear(1.2, -(128 * 0.15))
            .sharpen({ sigma: 1.5 })
            .tint({ r: 180, g: 200, b: 255 });
    } else if (colorTone.includes('黑白') || colorTone.includes('灰')) {
        // 黑白电影感
        console.log('  应用黑白滤镜');
        return image
            .grayscale()  // 转为黑白
            .linear(1.3, -(128 * 0.2))
            .sharpen({ sigma: 2 })
            .gamma(1.15);
    } else {
        // 默认强烈电影感处理（保持原色）
        console.log('  应用默认电影感滤镜');
        return image
            .modulate({
                brightness: 1.05,
                saturation: 1.25,
            })
            .linear(1.25, -(128 * 0.2))
            .sharpen({ sigma: 2 })
            .gamma(1.2);
    }
}

/**
 * 创建拉伸式字幕图SVG（电影感台词拼接风格）
 */
function createSubtitleSVG(width, height, subtitles) {
    const svgHeight = Math.floor(height * 0.35); // 字幕区域高度
    
    // 确保subtitles是数组
    let lines = Array.isArray(subtitles) ? [...subtitles] : [subtitles];
    
    // 移除所有标点符号
    lines = lines.map(line => {
        return line.replace(/[，。；！？、,.;!?]/g, '').trim();
    });
    
    // 过滤空行，限制最多8行
    const displayLines = lines.filter(l => l.length > 0).slice(0, 8);
    
    console.log(`📝 字幕行数: ${displayLines.length}行`);
    console.log(`📝 字幕内容:`, displayLines);
    
    // 计算字号和行高
    const fontSize = Math.floor(width / 35); // 适中字号
    const lineHeight = fontSize * 1.8;       // 行间距
    const totalHeight = displayLines.length * lineHeight;
    const startY = (svgHeight - totalHeight) / 2 + lineHeight * 0.6;
    
    // 生成每一行的SVG text元素
    const textElements = displayLines.map((line, index) => {
        const y = startY + (index * lineHeight);
        return `
            <text 
                x="50%" 
                y="${y}" 
                text-anchor="middle" 
                dominant-baseline="middle"
                class="subtitle"
            >${escapeXml(line)}</text>
        `;
    }).join('');

    return `
        <svg width="${width}" height="${svgHeight}">
            <style>
                .subtitle {
                    font-family: 'Noto Sans CJK SC', 'Noto Sans SC', 'WenQuanYi Zen Hei', 'WenQuanYi Micro Hei', 'Microsoft YaHei', 'SimHei', 'STHeiti', 'PingFang SC', Arial, sans-serif;
                    font-size: ${fontSize}px;
                    font-weight: 900;
                    fill: white;
                    stroke: black;
                    stroke-width: 4px;
                    paint-order: stroke;
                    letter-spacing: 3px;
                }
            </style>
            ${textElements}
        </svg>
    `;
}

/**
 * 转义XML特殊字符
 */
function escapeXml(text) {
    return text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;');
}

module.exports = {
    generateMoviePosterLocal,
    createSubtitleSVG,
    escapeXml
};
