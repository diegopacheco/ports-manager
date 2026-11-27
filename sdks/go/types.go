package portsmanager

import (
	"fmt"
	"strconv"
	"strings"
)

type PortEntry struct {
	Port      int
	Protocol  string
	Address   string
	Pid       *int
	Process   string
	App       string
	Source    string
	Cluster   *string
	Namespace *string
}

type Reservation struct {
	Port int
	App  string
}

type AppPort struct {
	Port           int
	ProductionPort int
	App            string
}

var ProductionVars = []string{"ENV", "ENVIRONMENT", "APP_ENV", "DEPLOY_ENV", "NODE_ENV"}

func IsProduction(getenv func(string) string) bool {
	for _, name := range ProductionVars {
		switch strings.ToLower(strings.TrimSpace(getenv(name))) {
		case "prod", "production":
			return true
		}
	}
	return false
}

type ParseError struct {
	Reason string
}

func (e *ParseError) Error() string {
	return "parse error: " + e.Reason
}

func ValidatePort(port int) error {
	if port < 1 || port > 65535 {
		return fmt.Errorf("port must be between 1 and 65535, got %d", port)
	}
	return nil
}

func ParseEntries(body string) ([]PortEntry, error) {
	entries := []PortEntry{}
	for _, line := range lines(body) {
		entry, err := parseEntry(line)
		if err != nil {
			return nil, err
		}
		entries = append(entries, entry)
	}
	return entries, nil
}

func ParseReservation(body string) (Reservation, error) {
	ls := lines(body)
	if len(ls) != 1 {
		return Reservation{}, &ParseError{fmt.Sprintf("expected one reservation line, got %d", len(ls))}
	}
	f, err := fields(ls[0], 2)
	if err != nil {
		return Reservation{}, err
	}
	port, err := integer(f[0], "port")
	if err != nil {
		return Reservation{}, err
	}
	return Reservation{Port: port, App: f[1]}, nil
}

func ParseAppPort(body string) (AppPort, error) {
	ls := lines(body)
	if len(ls) != 1 {
		return AppPort{}, &ParseError{fmt.Sprintf("expected one app port line, got %d", len(ls))}
	}
	f, err := fields(ls[0], 3)
	if err != nil {
		return AppPort{}, err
	}
	port, err := integer(f[0], "port")
	if err != nil {
		return AppPort{}, err
	}
	production, err := integer(f[1], "production port")
	if err != nil {
		return AppPort{}, err
	}
	return AppPort{Port: port, ProductionPort: production, App: f[2]}, nil
}

func parseEntry(line string) (PortEntry, error) {
	f, err := fields(line, 9)
	if err != nil {
		return PortEntry{}, err
	}
	port, err := integer(f[0], "port")
	if err != nil {
		return PortEntry{}, err
	}
	var pid *int
	if f[3] != "-" {
		p, err := integer(f[3], "pid")
		if err != nil {
			return PortEntry{}, err
		}
		pid = &p
	}
	if f[6] != "host" && f[6] != "kind" && f[6] != "minikube" {
		return PortEntry{}, &ParseError{"unknown source: " + f[6]}
	}
	return PortEntry{
		Port:      port,
		Protocol:  f[1],
		Address:   f[2],
		Pid:       pid,
		Process:   f[4],
		App:       f[5],
		Source:    f[6],
		Cluster:   optional(f[7]),
		Namespace: optional(f[8]),
	}, nil
}

func lines(body string) []string {
	out := []string{}
	for _, line := range strings.Split(body, "\n") {
		if line != "" {
			out = append(out, line)
		}
	}
	return out
}

func fields(line string, count int) ([]string, error) {
	f := strings.Split(line, "\t")
	if len(f) != count {
		return nil, &ParseError{fmt.Sprintf("expected %d fields, got %d: %q", count, len(f), line)}
	}
	return f, nil
}

func integer(value, name string) (int, error) {
	n, err := strconv.Atoi(value)
	if err != nil || n < 0 {
		return 0, &ParseError{fmt.Sprintf("%s is not an integer: %q", name, value)}
	}
	return n, nil
}

func optional(value string) *string {
	if value == "-" {
		return nil
	}
	return &value
}
