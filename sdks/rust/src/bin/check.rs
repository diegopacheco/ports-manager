use ports_manager::{Client, Error};
use std::process::ExitCode;

fn run() -> Result<(), Error> {
    let client = Client::new(None)?;
    println!("{}", client.list_ports()?.len());
    println!("reserved {}", client.next_free_port("sdk-rust")?.port);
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
