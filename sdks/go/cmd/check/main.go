package main

import (
	"fmt"
	"os"

	portsmanager "github.com/diegopacheco/ports-manager/sdks/go"
)

func main() {
	client := portsmanager.NewClient("")
	ports, err := client.ListPorts()
	if err != nil {
		fail(err)
	}
	fmt.Println(len(ports))
	reservation, err := client.NextFreePort("sdk-go")
	if err != nil {
		fail(err)
	}
	fmt.Printf("reserved %d\n", reservation.Port)
	if _, err := client.SetProductionPort(reservation.Port, 18080); err != nil {
		fail(err)
	}
	resolved, err := client.ResolvePort("sdk-go")
	if err != nil {
		fail(err)
	}
	fmt.Printf("resolved %d\n", resolved)
}

func fail(err error) {
	fmt.Fprintln(os.Stderr, "check failed:", err)
	os.Exit(1)
}
