use ports_manager::{Client, Error};
use std::process::ExitCode;

fn run() -> Result<(), Error> {
    let client = Client::new(None)?;
    println!("{}", client.list_ports()?.len());
    let reservation = client.next_free_port("sdk-rust")?;
    println!("reserved {}", reservation.port);
    client.set_production_port(i64::from(reservation.port), 18080)?;
    println!("resolved {}", client.resolve_port("sdk-rust")?);
    Ok(())
}

fn main() -> ExitCode {
    match run() {
        Ok(()) => ExitCode::SUCCESS,
        Err(e) => {
            eprintln!("check failed: {e}");
            ExitCode::FAILURE
        }
    }
}
