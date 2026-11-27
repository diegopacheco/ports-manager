package portsmanager

import (
	"errors"
	"reflect"
	"testing"
)

const body = "5000\ttcp\t*\t698\tControlCenter\tControlCenter\thost\t-\t-\n30080\ttcp\t10.96.0.5\t-\tsvc/NodePort\tweb\tkind\tdev\tshop\n"

func ptr[T any](v T) *T { return &v }

func TestParseEntriesHostAndCluster(t *testing.T) {
	got, err := ParseEntries(body)
	if err != nil {
		t.Fatal(err)
	}
	want := []PortEntry{
		{Port: 5000, Protocol: "tcp", Address: "*", Pid: ptr(698), Process: "ControlCenter", App: "ControlCenter", Source: "host"},
		{Port: 30080, Protocol: "tcp", Address: "10.96.0.5", Process: "svc/NodePort", App: "web", Source: "kind", Cluster: ptr("dev"), Namespace: ptr("shop")},
	}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("got %+v want %+v", got, want)
	}
}

func TestDashMeansNilOnlyForOptionalFields(t *testing.T) {
	got, err := ParseEntries("80\ttcp\t-\t-\t-\t-\tminikube\t-\t-\n")
	if err != nil {
		t.Fatal(err)
	}
	e := got[0]
	if e.Pid != nil || e.Cluster != nil || e.Namespace != nil {
		t.Fatalf("expected nil optionals, got %+v", e)
	}
	if e.Address != "-" {
		t.Fatalf("address must stay raw, got %q", e.Address)
	}
}

func TestEmptyBodyIsEmptyList(t *testing.T) {
	got, err := ParseEntries("")
	if err != nil || got == nil || len(got) != 0 {
		t.Fatalf("got %v %v", got, err)
	}
}

func TestMalformedLinesAreRejected(t *testing.T) {
	bad := []string{
		"5000\ttcp\t*\t698\tControlCenter\tControlCenter\thost\t-\n",
		"5000\ttcp\t*\t698\tControlCenter\tControlCenter\thost\t-\t-\textra\n",
		"abc\ttcp\t*\t698\tp\ta\thost\t-\t-\n",
		"80\ttcp\t*\tx1\tp\ta\thost\t-\t-\n",
		"80\ttcp\t*\t1\tp\ta\tdocker\t-\t-\n",
	}
	for _, line := range bad {
		var pe *ParseError
		if _, err := ParseEntries(line); !errors.As(err, &pe) {
			t.Errorf("expected ParseError for %q, got %v", line, err)
		}
	}
}

func TestParseReservation(t *testing.T) {
	got, err := ParseReservation("4100\tsdk-go\n")
	if err != nil || got != (Reservation{Port: 4100, App: "sdk-go"}) {
		t.Fatalf("got %+v %v", got, err)
	}
	for _, b := range []string{"", "4100\n", "x\tapp\n", "1\ta\n2\tb\n"} {
		if _, err := ParseReservation(b); err == nil {
			t.Errorf("expected error for %q", b)
		}
	}
}

func TestValidatePort(t *testing.T) {
	for _, p := range []int{1, 65535} {
		if err := ValidatePort(p); err != nil {
			t.Errorf("port %d should be valid: %v", p, err)
		}
	}
	for _, p := range []int{0, -1, 65536} {
		if err := ValidatePort(p); err == nil {
			t.Errorf("port %d should be invalid", p)
		}
	}
}

func TestGetPortValidatesBeforeRequest(t *testing.T) {
	c := NewClient("http://127.0.0.1:1")
	if _, err := c.GetPort(0); err == nil || err.Error() != "port must be between 1 and 65535, got 0" {
		t.Fatalf("expected validation error, got %v", err)
	}
}

func TestParseAppPort(t *testing.T) {
	got, err := ParseAppPort("4100\t8080\tsdk-go\n")
	if err != nil || got != (AppPort{Port: 4100, ProductionPort: 8080, App: "sdk-go"}) {
		t.Fatalf("got %+v %v", got, err)
	}
	for _, b := range []string{"", "4100\tsdk\n", "4100\tx\tsdk\n", "1\t2\ta\n3\t4\tb\n"} {
		if _, err := ParseAppPort(b); err == nil {
			t.Errorf("expected error for %q", b)
		}
	}
}

func TestEverySupportedVariableSetToProdOrProductionMeansProduction(t *testing.T) {
	for _, name := range ProductionVars {
		for _, value := range []string{"prod", "production", " PROD "} {
			env := map[string]string{name: value}
			if !IsProduction(func(k string) string { return env[k] }) {
				t.Errorf("%s=%q should be production", name, value)
			}
		}
	}
}

func TestOtherValuesAndVariablesAreNotProduction(t *testing.T) {
	for _, env := range []map[string]string{{}, {"ENV": "staging"}, {"ENV": "preprod"}, {"NODE_ENV": "development"}, {"PROD": "true"}} {
		if IsProduction(func(k string) string { return env[k] }) {
			t.Errorf("%v should not be production", env)
		}
	}
}

func TestSetProductionPortValidatesBeforeRequest(t *testing.T) {
	c := NewClient("http://127.0.0.1:1")
	if _, err := c.SetProductionPort(0, 80); err == nil {
		t.Fatal("expected validation error for port 0")
	}
	if _, err := c.SetProductionPort(80, 70000); err == nil {
		t.Fatal("expected validation error for production port 70000")
	}
}
