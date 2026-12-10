pub const MAX_PIXELS: usize = 16_777_216;

pub fn luminance(pixel: &[u8]) -> u8 {
    ((77 * pixel[0] as u32 + 150 * pixel[1] as u32 + 29 * pixel[2] as u32 + 128) >> 8) as u8
}

pub fn grayscale(pixels: &mut [u8]) {
    for pixel in pixels.chunks_exact_mut(4) {
        let gray = luminance(pixel);
        pixel[..3].fill(gray);
    }
}

pub fn resize(pixels: &[u8], width: usize, height: usize, edge: usize) -> (usize, usize, Vec<u8>) {
    let longest = width.max(height);
    if edge >= longest {
        return (width, height, pixels.to_vec());
    }
    let scaled = |length: usize| ((length * edge + longest / 2) / longest).max(1);
    let (out_width, out_height) = (scaled(width), scaled(height));
    let mut output = Vec::with_capacity(out_width * out_height * 4);
    for y in 0..out_height {
        let source_y = (2 * y + 1) * height / (2 * out_height);
        for x in 0..out_width {
            let source_x = (2 * x + 1) * width / (2 * out_width);
            let offset = 4 * (source_y * width + source_x);
            output.extend_from_slice(&pixels[offset..offset + 4]);
        }
    }
    (out_width, out_height, output)
}

/// Harris response over a 3×3 window, followed by local maximum suppression.
pub fn corners(pixels: &[u8], width: usize, height: usize) -> Vec<(usize, usize)> {
    if width < 7 || height < 7 {
        return Vec::new();
    }
    let gray: Vec<_> = pixels
        .chunks_exact(4)
        .map(|p| f32::from(luminance(p)) * f32::from(p[3]) / 255.0)
        .collect();
    let mut gradients = vec![(0.0, 0.0, 0.0); width * height];
    for y in 1..height - 1 {
        for x in 1..width - 1 {
            let i = y * width + x;
            let dx = gray[i + 1] - gray[i - 1];
            let dy = gray[i + width] - gray[i - width];
            gradients[i] = (dx * dx, dy * dy, dx * dy);
        }
    }
    let mut scores = vec![0.0_f32; width * height];
    let mut peak = 0.0_f32;
    for y in 2..height - 2 {
        for x in 2..width - 2 {
            let (mut xx, mut yy, mut xy) = (0.0, 0.0, 0.0);
            for row in y - 1..=y + 1 {
                for column in x - 1..=x + 1 {
                    let (a, b, c) = gradients[row * width + column];
                    xx += a;
                    yy += b;
                    xy += c;
                }
            }
            let score = xx * yy - xy * xy - 0.04 * (xx + yy).powi(2);
            scores[y * width + x] = score;
            peak = peak.max(score);
        }
    }
    let threshold = (peak * 0.015).max(1000.0);
    let mut candidates = Vec::new();
    for y in 3..height - 3 {
        for x in 3..width - 3 {
            let index = y * width + x;
            let score = scores[index];
            if score >= threshold
                && (y - 2..=y + 2).all(|row| {
                    (x - 2..=x + 2).all(|column| {
                        let neighbor = row * width + column;
                        scores[neighbor] < score || (scores[neighbor] == score && neighbor >= index)
                    })
                })
            {
                candidates.push((score, x, y));
            }
        }
    }
    candidates.sort_unstable_by(|a, b| b.0.total_cmp(&a.0).then(a.2.cmp(&b.2)).then(a.1.cmp(&b.1)));
    candidates
        .into_iter()
        .take(500)
        .map(|(_, x, y)| (x, y))
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn grayscale_preserves_alpha() {
        let mut pixels = [255, 0, 0, 90];
        grayscale(&mut pixels);
        assert_eq!(pixels, [77, 77, 77, 90]);
    }

    #[test]
    fn resize_preserves_aspect_and_does_not_upscale() {
        let pixels = vec![180; 8 * 4 * 4];
        assert_eq!(resize(&pixels, 8, 4, 4), (4, 2, vec![180; 32]));
        assert_eq!(resize(&pixels, 8, 4, 10), (8, 4, pixels));
    }

    #[test]
    fn harris_finds_square_corners_and_rejects_flat_regions() {
        let mut pixels = vec![255; 32 * 32 * 4];
        assert!(corners(&pixels, 32, 32).is_empty());
        for y in 8..24 {
            for x in 8..24 {
                let offset = (y * 32 + x) * 4;
                pixels[offset..offset + 3].fill(0);
            }
        }
        let features = corners(&pixels, 32, 32);
        assert_eq!(features.len(), 4);
        for (x, y) in [(8, 8), (23, 8), (8, 23), (23, 23)] {
            assert!(features
                .iter()
                .any(|&(a, b)| a.abs_diff(x) <= 1 && b.abs_diff(y) <= 1));
        }
    }
}
