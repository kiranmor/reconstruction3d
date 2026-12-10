use parallax_engine::{corners, grayscale, resize, MAX_PIXELS};
use std::env;
use std::io::{self, Read, Write};

fn run() -> Result<(), Box<dyn std::error::Error>> {
    let mut args = env::args().skip(1);
    let operation = args.next().ok_or("missing operation")?;
    let width: usize = args.next().ok_or("missing width")?.parse()?;
    let height: usize = args.next().ok_or("missing height")?.parse()?;
    let edge: usize = args.next().ok_or("missing resize edge")?.parse()?;
    let count = width.checked_mul(height).ok_or("invalid dimensions")?;
    if count == 0 || count > MAX_PIXELS || (operation == "corners" && width.max(height) > 1600) {
        return Err("invalid dimensions".into());
    }
    let mut pixels = vec![0; count * 4];
    io::stdin().lock().read_exact(&mut pixels)?;
    let mut output = io::BufWriter::new(io::stdout().lock());
    let (width, height, pixels) = match operation.as_str() {
        "resize" if (1..=4096).contains(&edge) => resize(&pixels, width, height, edge),
        "grayscale" => {
            grayscale(&mut pixels);
            (width, height, pixels)
        }
        "corners" => {
            write!(output, "[")?;
            for (index, (x, y)) in corners(&pixels, width, height).into_iter().enumerate() {
                if index != 0 {
                    write!(output, ",")?;
                }
                write!(output, "[{x},{y}]")?;
            }
            write!(output, "]")?;
            output.flush()?;
            return Ok(());
        }
        _ => return Err("invalid operation".into()),
    };
    output.write_all(&(width as u32).to_le_bytes())?;
    output.write_all(&(height as u32).to_le_bytes())?;
    output.write_all(&pixels)?;
    output.flush()?;
    Ok(())
}

fn main() {
    if let Err(error) = run() {
        eprintln!("{error}");
        std::process::exit(1);
    }
}
