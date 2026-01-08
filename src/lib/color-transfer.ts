export interface ColorStats {
    mean: [number, number, number];
    std: [number, number, number];
}

// --- Constants (Global) ---
export const RESIZE_LONG_EDGE = 3000;
export const PREVIEW_EDGE = 1000;

// --- Math & Color Logic ---

const TABLE_sRGBToLinear = new Float32Array(256);
const TABLE_linearToSRGB = new Uint8Array(4096);

for (let i = 0; i < 256; i++) {
    const x = i / 255;
    TABLE_sRGBToLinear[i] = x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
}

const sRGBToLinear = (x: number): number => {
    return TABLE_sRGBToLinear[x];
};

const linearToSRGB = (x: number): number => {
    const val = x <= 0.0031308 ? x * 12.92 : 1.055 * Math.pow(x, 1 / 2.4) - 0.055;
    return Math.round(Math.min(255, Math.max(0, val * 255)));
};

// Oklab Matrices (D65)
export const rgb2oklab = (r: number, g: number, b: number): [number, number, number] => {
    // 1. Linear RGB
    const rL = TABLE_sRGBToLinear[r];
    const gL = TABLE_sRGBToLinear[g];
    const bL = TABLE_sRGBToLinear[b];

    // 2. Linear RGB -> LMS (Oklab specific matrix)
    const l_ = 0.4122214708 * rL + 0.5363325363 * gL + 0.0514459929 * bL;
    const m_ = 0.2119034982 * rL + 0.6806995451 * gL + 0.1073969566 * bL;
    const s_ = 0.0883024619 * rL + 0.2817188376 * gL + 0.6299787005 * bL;

    // 3. Non-linear transform (cube root approximation)
    const l__ = Math.cbrt(l_);
    const m__ = Math.cbrt(m_);
    const s__ = Math.cbrt(s_);

    // 4. LMS -> Oklab
    const L = 0.2104542553 * l__ + 0.7936177850 * m__ - 0.0040720468 * s__;
    const a = 1.9779984951 * l__ - 2.4285922050 * m__ + 0.4505937099 * s__;
    const b_val = 0.0259040371 * l__ + 0.7827717662 * m__ - 0.8086757660 * s__;

    return [L, a, b_val];
};

export const oklab2rgb = (L: number, a: number, b: number): [number, number, number] => {
    // 1. Oklab -> LMS
    const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
    const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
    const s_ = L - 0.0894841775 * a - 1.2914855480 * b;

    // 2. LMS non-linear inverse (cube)
    const l__ = l_ * l_ * l_;
    const m__ = m_ * m_ * m_;
    const s__ = s_ * s_ * s_;

    // 3. LMS -> Linear RGB
    const rL = 4.0767416621 * l__ - 3.3077115913 * m__ + 0.2309699292 * s__;
    const gL = -1.2684380046 * l__ + 2.6097574011 * m__ - 0.3413193965 * s__;
    const bL = -0.0041960863 * l__ - 0.7034186147 * m__ + 1.7076147010 * s__;

    return [linearToSRGB(rL), linearToSRGB(gL), linearToSRGB(bL)];
};

// Aliases
const rgb2lab = rgb2oklab;
const lab2rgb = oklab2rgb;

export const computeStats = (ctx: CanvasRenderingContext2D, width: number, height: number): ColorStats => {
    const imgData = ctx.getImageData(0, 0, width, height);
    const data = imgData.data;
    const lVals: number[] = [];
    const aVals: number[] = [];
    const bVals: number[] = [];

    for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        // if (r > 250 && g > 250 && b > 250) continue; // Remove highlight filter
        // if (r < 5 && g < 5 && b < 5) continue; // Remove shadow filter
        const [l, a, bb] = rgb2lab(r, g, b);
        lVals.push(l);
        aVals.push(a);
        bVals.push(bb);
    }

    const n = lVals.length;
    if (n === 0) return { mean: [0, 0, 0], std: [1, 1, 1] };
    const meanL = lVals.reduce((a, c) => a + c, 0) / n;
    const meanA = aVals.reduce((a, c) => a + c, 0) / n;
    const meanB = bVals.reduce((a, c) => a + c, 0) / n;
    const varL = lVals.reduce((a, c) => a + Math.pow(c - meanL, 2), 0) / n;
    const varA = aVals.reduce((a, c) => a + Math.pow(c - meanA, 2), 0) / n;
    const varB = bVals.reduce((a, c) => a + Math.pow(c - meanB, 2), 0) / n;
    const stdL = Math.sqrt(varL);
    const stdA = Math.sqrt(varA);
    const stdB = Math.sqrt(varB);

    console.log('Target Stats:', {
        mean: [meanL, meanA, meanB],
        std: [stdL, stdA, stdB],
        pixelCount: n,
        totalPixels: width * height
    });
    return {
        mean: [meanL, meanA, meanB],
        std: [stdL, stdA, stdB]
    };
};

export const processImageBuffer = (
    imgData: ImageData,
    refStats: ColorStats,
    tgtStats: ColorStats,
    intensity: number, // 0 to 100, 50 = standard
    shadowStrength: number = 50 // 0 to 100, 50 = 50% crush, 0 = no crush, 100 = full crush
): ImageData => {
    const data = imgData.data;
    // Clone data for output (don't mutate original if cached)
    const output = new ImageData(new Uint8ClampedArray(data), imgData.width, imgData.height);
    const outData = output.data;

    // Calculate interpolation factor, 0-100 -> 0.0-2.0
    // ユーザーフィードバック:
    // 「強度35くらいがベスト。今の35を、新しい50(デフォルト)にしてほしい」
    // 以前: k = intensity / 80.0
    // 旧35のときのk = 35 / 80 = 0.4375
    // 新50のときにk=0.4375にするには: 50 / X = 0.4375 -> X = 114.28...
    // よって 114.0 で割る設定にする。
    const k = intensity / 114.0;

    // Shadow Crush Factor
    // 0 (Light) -> 1.0 min factor (No darkening)
    // 100 (Black) -> 0.0 min factor (Pitch black)
    // ユーザー要望: スライダー65-70くらいがベストだった
    // -> デフォルト50のときに、そのくらいの強度(x0.3付近)になるように係数1.4倍
    const crushMinFactor = Math.max(0, 1.0 - (shadowStrength / 100.0) * 1.4);

    // Pre-calculate global constants for speed
    // ターゲット画像の標準偏差が極端に小さい場合、倍率が暴走して色が破綻するのを防ぐため、
    // 倍率に上限(CAP)を設ける。
    const SCALE_CAP = 3.0; // 最大3倍まで（5.0から厳しくした）

    // ■ ユーザー要望対応: 彩度(標準偏差)の上限キャップ
    // お手本画像の彩度が強すぎる(stdが大きい)場合、その強さをそのまま適用すると色が破綻する。
    // そのため、計算に使うお手本の彩度値に上限を設け、「彩度100のお手本が来ても50として扱う」ような処理を行う。
    // Log空間なので値は小さい(0.15は安全側だが、青空などの綺麗な色が出にくいので0.18に緩和)
    const REF_STD_CAP = 0.18;

    const effectiveRefStdL = Math.min(refStats.std[0], REF_STD_CAP);
    const effectiveRefStdA = Math.min(refStats.std[1], REF_STD_CAP);
    const effectiveRefStdB = Math.min(refStats.std[2], REF_STD_CAP);

    // 生の倍率 (Cap済みのお手本stdを使用)
    const rawScaleL = (tgtStats.std[0] > 0.01) ? Math.min(SCALE_CAP, effectiveRefStdL / tgtStats.std[0]) : 1;
    const rawScaleA = (tgtStats.std[1] > 0.01) ? Math.min(SCALE_CAP, effectiveRefStdA / tgtStats.std[1]) : 1;
    const rawScaleB = (tgtStats.std[2] > 0.01) ? Math.min(SCALE_CAP, effectiveRefStdB / tgtStats.std[2]) : 1;

    // Soft Reinhard: コントラスト（stdの比）を完全に適用せず、元の画像との中間にする
    // 例: 0.5 = 元のコントラストと、お手本のコントラストの中間
    // ユーザー要望に合わせ調整 (1.0 -> 0.95: ほぼMAXだが少し安全マージン)
    const BLEND_STD = 0.95;
    const scaleL_std = 1.0 + (rawScaleL - 1.0) * BLEND_STD;
    const scaleA_std = 1.0 + (rawScaleA - 1.0) * BLEND_STD;
    const scaleB_std = 1.0 + (rawScaleB - 1.0) * BLEND_STD;

    console.log('Scaling Factors (Soft+RefCap):', { scaleL_std, scaleA_std, scaleB_std, refCap: REF_STD_CAP });

    // Soft Reinhard: 平均値のシフト（明るさ・色味の変更）も和らげる
    // 1.0 = 完全にお手本に合わせる, 0.5 = 元の明るさを半分残す
    // Oklab調整: 変化量を取り戻すために強める (0.5/0.6 -> 0.8/0.8)
    const BLEND_MEAN_L = 0.8;
    const BLEND_MEAN_C = 0.8;

    // Coefficients
    const A_L = 1 + (scaleL_std - 1) * k;
    const B_L = (refStats.mean[0] - tgtStats.mean[0] * scaleL_std) * k * BLEND_MEAN_L;

    const A_a = 1 + (scaleA_std - 1) * k;
    const B_a = (refStats.mean[1] - tgtStats.mean[1] * scaleA_std) * k * BLEND_MEAN_C;

    const A_b = 1 + (scaleB_std - 1) * k;
    const B_b = (refStats.mean[2] - tgtStats.mean[2] * scaleB_std) * k * BLEND_MEAN_C;

    // Apply linear transform
    // Note: 標準の式は L_new = (L_old - Tgt_Mean) * Scale + Ref_Mean
    // 展開すると: L_new = L_old * Scale + (Ref_Mean - Tgt_Mean * Scale)
    // 今回は後半のオフセット項(B_L, B_a, B_b)にBLEND係数を掛けて弱めている

    for (let i = 0; i < outData.length; i += 4) {
        const [l, a, b] = rgb2lab(outData[i], outData[i + 1], outData[i + 2]);

        let l_new = l * A_L + B_L;
        // 適用したい新しい色 (Potential new color)
        const a_new_raw = a * A_a + B_a;
        const b_new_raw = b * A_b + B_b;

        // シャドウを引き締める (Shadow Crush)
        // カラー転送で黒が浮いてしまうのを防ぐため、暗部をわずかに沈める
        // lは0.0〜1.0 (OklabのLは0~1でおおよそリニア)
        // 例: 輝度0.2以下の部分を少し暗くする
        // 2. コントラスト微増強 (S-Curve的な効果)
        // 全体的に眠い感じになるのを防ぐため、明暗差を少し広げる
        // 中心(0.5)を基準に1.1倍に引き伸ばす
        l_new = (l_new - 0.5) * 1.1 + 0.5;

        // 3. 強力なシャドウ引き締め (Shadow Crush)
        // ユーザー要望: もっと明るいエリア（中間調付近）まで引き締めたい
        // 範囲をL<0.35 -> L<0.65 (65%グレー) まで大幅に拡大
        // これにより、中間調も少し暗くなり、全体的に「重厚」な感じになる
        if (l_new < 0.65) {
            // l=0.65 -> 1.0倍, l=0.0 -> crushMinFactor倍
            const crush = crushMinFactor + (l_new / 0.65) * (1.0 - crushMinFactor);
            l_new *= crush;
        }

        // ハイライト・シャドウ保護 (Luminance Masking)
        // 白飛びや黒つぶれ領域に色を乗せてしまうと「濁り」の原因になるため、
        // 輝度(l)の両端では元の色 (a, b) を維持するウェイトをかける。
        // lはOklabのL値 (0.0=黒 〜 1.0=白)
        // 以前のCIELAB(log)と異なりリニアに近い

        // Oklab Lの目安: 
        // 0.0=Black, 1.0=White (Diffuse White usually, highlights can go >1.0)

        let weight = 1.0;

        // ハイライト保護: L > 0.90 あたりから
        if (l > 0.90) {
            // 白に近づくほど weight -> 0
            weight = Math.max(0, 1.0 - (l - 0.90) * 10.0);
        } else if (l < 0.08) {
            // シャドウ保護: 
            // 黒をかなり沈めたので、色がつくと目立つ。保護範囲を広げる(0.08)
            // 黒に近づくほど weight -> 0
            weight = Math.max(0, l * 12.5); // 0.08 * 12.5 = 1.0
        }

        // ウェイトに基づいてブレンド
        const a_final = a + (a_new_raw - a) * weight;
        const b_final = b + (b_new_raw - b) * weight;

        const [r, g, bb] = lab2rgb(l_new, a_final, b_final);
        outData[i] = r;
        outData[i + 1] = g;
        outData[i + 2] = bb;
    }

    return output;
};
