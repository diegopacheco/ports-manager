import unittest

from ports_manager import (
    PRODUCTION_VARS,
    AppPort,
    Client,
    ParseError,
    PortEntry,
    Reservation,
    is_production,
    parse_app_port,
    parse_entries,
    parse_reservation,
    validate_port,
)

BODY = "5000\ttcp\t*\t698\tControlCenter\tControlCenter\thost\t-\t-\n30080\ttcp\t10.96.0.5\t-\tsvc/NodePort\tweb\tkind\tdev\tshop\n"


class ParseEntriesTest(unittest.TestCase):
    def test_parses_host_and_cluster_lines(self):
        self.assertEqual(
            parse_entries(BODY),
            [
                PortEntry(5000, "tcp", "*", 698, "ControlCenter", "ControlCenter", "host", None, None),
                PortEntry(30080, "tcp", "10.96.0.5", None, "svc/NodePort", "web", "kind", "dev", "shop"),
            ],
        )

    def test_dash_means_none_only_for_optional_fields(self):
        entry = parse_entries("80\ttcp\t-\t-\t-\t-\tminikube\t-\t-\n")[0]
        self.assertIsNone(entry.pid)
        self.assertIsNone(entry.cluster)
        self.assertIsNone(entry.namespace)
        self.assertEqual(entry.address, "-")

    def test_empty_body_is_empty_list(self):
        self.assertEqual(parse_entries(""), [])

    def test_wrong_field_count_is_rejected(self):
        with self.assertRaises(ParseError):
            parse_entries("5000\ttcp\t*\t698\tControlCenter\tControlCenter\thost\t-\n")
        with self.assertRaises(ParseError):
            parse_entries("5000\ttcp\t*\t698\tControlCenter\tControlCenter\thost\t-\t-\textra\n")

    def test_non_numeric_port_or_pid_is_rejected(self):
        with self.assertRaises(ParseError):
            parse_entries("abc\ttcp\t*\t698\tp\ta\thost\t-\t-\n")
        with self.assertRaises(ParseError):
            parse_entries("80\ttcp\t*\tx1\tp\ta\thost\t-\t-\n")

    def test_unknown_source_is_rejected(self):
        with self.assertRaises(ParseError):
            parse_entries("80\ttcp\t*\t1\tp\ta\tdocker\t-\t-\n")


class ParseReservationTest(unittest.TestCase):
    def test_parses_port_and_app(self):
        self.assertEqual(parse_reservation("4100\tsdk-python\n"), Reservation(4100, "sdk-python"))

    def test_malformed_reservation_is_rejected(self):
        for body in ["", "4100\n", "x\tapp\n", "1\ta\n2\tb\n"]:
            with self.assertRaises(ParseError, msg=body):
                parse_reservation(body)


class ValidatePortTest(unittest.TestCase):
    def test_accepts_bounds(self):
        self.assertEqual(validate_port(1), 1)
        self.assertEqual(validate_port(65535), 65535)

    def test_rejects_out_of_range_and_non_int(self):
        for value in [0, 65536, -1, True, "80", 80.0]:
            with self.assertRaises(ValueError, msg=repr(value)):
                validate_port(value)


class ParseAppPortTest(unittest.TestCase):
    def test_parses_normal_port_production_port_and_app(self):
        self.assertEqual(parse_app_port("4100\t8080\tsdk\n"), AppPort(4100, 8080, "sdk"))

    def test_malformed_app_port_is_rejected(self):
        for body in ["", "4100\tsdk\n", "4100\tx\tsdk\n", "1\t2\ta\n3\t4\tb\n"]:
            with self.assertRaises(ParseError, msg=body):
                parse_app_port(body)


class IsProductionTest(unittest.TestCase):
    def test_every_supported_variable_set_to_prod_or_production_means_production(self):
        for name in PRODUCTION_VARS:
            for value in ["prod", "production", " PROD "]:
                self.assertTrue(is_production({name: value}), msg=f"{name}={value}")

    def test_other_values_and_other_variables_are_not_production(self):
        for env in [{}, {"ENV": "staging"}, {"ENV": "preprod"}, {"NODE_ENV": "development"}, {"PROD": "true"}]:
            self.assertFalse(is_production(env), msg=repr(env))

    def test_set_production_port_validates_both_ports_before_any_request(self):
        client = Client("http://127.0.0.1:1")
        with self.assertRaises(ValueError):
            client.set_production_port(0, 80)
        with self.assertRaises(ValueError):
            client.set_production_port(80, 70000)


if __name__ == "__main__":
    unittest.main()
