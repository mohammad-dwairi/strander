//! What a file is, by its own bytes: what its name says of it, or GitHub, does not count.

/// The most pixels of an image that is shown. A small file can be one of any size, and each pixel takes four bytes once drawn.
const MOST_PIXELS: u64 = 50_000_000;

/// Whether `bytes` are an image that is shown: a PNG, a JPEG, a GIF or a WebP, of a size that can be drawn. An SVG is
/// none, because it is a page of its own.
pub(in crate::code) fn is_shown(bytes: &[u8]) -> bool {
    let size = png(bytes)
        .or_else(|| gif(bytes))
        .or_else(|| webp(bytes))
        .or_else(|| jpeg(bytes));
    size.is_some_and(|(width, height)| (1..=MOST_PIXELS).contains(&(width * height)))
}

type Size = (u64, u64);

fn part<const LENGTH: usize>(bytes: &[u8], at: usize) -> Option<[u8; LENGTH]> {
    bytes.get(at..at + LENGTH)?.try_into().ok()
}

fn png(bytes: &[u8]) -> Option<Size> {
    let is_one = bytes.starts_with(b"\x89PNG\r\n\x1a\n") && part(bytes, 12)? == *b"IHDR";
    let side = |at| Some(u32::from_be_bytes(part(bytes, at)?).into());
    is_one.then_some(())?;
    Some((side(16)?, side(20)?))
}

fn gif(bytes: &[u8]) -> Option<Size> {
    let is_one = bytes.starts_with(b"GIF87a") || bytes.starts_with(b"GIF89a");
    let side = |at| Some(u16::from_le_bytes(part(bytes, at)?).into());
    is_one.then_some(())?;
    Some((side(6)?, side(8)?))
}

fn webp(bytes: &[u8]) -> Option<Size> {
    let is_one = bytes.starts_with(b"RIFF") && part(bytes, 8)? == *b"WEBP";
    is_one.then_some(())?;
    match &part::<4>(bytes, 12)? {
        b"VP8 " if part(bytes, 23)? == [0x9d, 0x01, 0x2a] => {
            let side = |at| Some(u64::from(u16::from_le_bytes(part(bytes, at)?) & 0x3fff));
            Some((side(26)?, side(28)?))
        }
        b"VP8L" if part(bytes, 20)? == [0x2f] => {
            let both = u32::from_le_bytes(part(bytes, 21)?);
            Some((
                u64::from(both & 0x3fff) + 1,
                u64::from(both >> 14 & 0x3fff) + 1,
            ))
        }
        b"VP8X" => {
            let side = |at| {
                let [low, middle, high] = part(bytes, at)?;
                Some(u64::from(u32::from_le_bytes([low, middle, high, 0])) + 1)
            };
            Some((side(24)?, side(27)?))
        }
        _ => None,
    }
}

fn jpeg(bytes: &[u8]) -> Option<Size> {
    bytes.starts_with(&[0xff, 0xd8, 0xff]).then_some(())?;
    let mut at = 2;
    loop {
        let [0xff, marker] = part(bytes, at)? else {
            return None;
        };
        match marker {
            // A byte that only fills up.
            0xff => at += 1,
            // The size stands in the first frame, whatever way it is packed.
            0xc0..=0xc3 | 0xc5..=0xc7 | 0xc9..=0xcb | 0xcd..=0xcf => {
                let side = |at| Some(u16::from_be_bytes(part(bytes, at)?).into());
                return Some((side(at + 7)?, side(at + 5)?));
            }
            0xd8..=0xda => return None,
            _ => at += 2 + usize::from(u16::from_be_bytes(part(bytes, at + 2)?)),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn png_of(width: u32, height: u32) -> Vec<u8> {
        let mut bytes = b"\x89PNG\r\n\x1a\n\0\0\0\x0dIHDR".to_vec();
        bytes.extend(width.to_be_bytes());
        bytes.extend(height.to_be_bytes());
        bytes
    }

    #[test]
    fn should_read_the_size_of_each_kind() {
        assert_eq!(png(&png_of(600, 400)), Some((600, 400)));
        assert_eq!(gif(b"GIF89a\x58\x02\x90\x01"), Some((600, 400)));
        let jpeg_of = b"\xff\xd8\xff\xe0\x00\x04ab\xff\xff\xc2\x00\x11\x08\x01\x90\x02\x58";
        assert_eq!(jpeg(jpeg_of), Some((600, 400)));
        let lossy = b"RIFF\0\0\0\0WEBPVP8 \0\0\0\0\0\0\0\x9d\x01\x2a\x58\x02\x90\x01";
        assert_eq!(webp(lossy), Some((600, 400)));
        let lossless = b"RIFF\0\0\0\0WEBPVP8L\0\0\0\0\x2f\x57\xc2\x63\x00";
        assert_eq!(webp(lossless), Some((600, 400)));
        let extended = b"RIFF\0\0\0\0WEBPVP8X\0\0\0\0\0\0\0\0\x57\x02\0\x8f\x01\0";
        assert_eq!(webp(extended), Some((600, 400)));
    }

    #[test]
    fn should_show_nothing_else() {
        assert!(is_shown(&png_of(600, 400)));
        for other in [
            &b""[..],
            b"<svg xmlns=\"http://www.w3.org/2000/svg\"/>",
            b"<!DOCTYPE html>",
            b"%PDF-1.7",
            b"\x89PNG\r\n\x1a\n",
            b"GIF89a\x01",
            b"\xff\xd8\xff\xe0",
            b"\xff\xd8\xff\xe0\x00\x00",
            b"RIFF\0\0\0\0WAVEfmt ",
            &png_of(0, 400),
            &png_of(u32::MAX, u32::MAX),
        ] {
            assert!(!is_shown(other), "{other:?}");
        }
    }
}
