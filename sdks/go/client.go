package portsmanager

import (
	"crypto/rand"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"strconv"
	"strings"
	"time"
)

const DefaultURL = "http://127.0.0.1:4747"

type HTTPError struct {
	Status int
	Body   string
}

func (e *HTTPError) Error() string {
	return fmt.Sprintf("HTTP %d: %s", e.Status, e.Body)
}

type Client struct {
	BaseURL       string
	CorrelationID string
	HTTP          *http.Client
}

func NewClient(baseURL string) *Client {
	if baseURL == "" {
		baseURL = os.Getenv("PM_URL")
	}
	if baseURL == "" {
		baseURL = DefaultURL
	}
	return &Client{
		BaseURL:       strings.TrimRight(baseURL, "/"),
		CorrelationID: rand.Text(),
		HTTP:          &http.Client{Timeout: 10 * time.Second},
	}
}

func (c *Client) ListPorts() ([]PortEntry, error) {
	return c.entries("GET", "/v1/ports")
}

func (c *Client) GetPort(port int) ([]PortEntry, error) {
	if err := ValidatePort(port); err != nil {
		return nil, err
	}
	return c.entries("GET", "/v1/ports/"+strconv.Itoa(port))
}

func (c *Client) GetApp(name string) ([]PortEntry, error) {
	return c.entries("GET", "/v1/apps/"+url.PathEscape(name))
}

func (c *Client) NextFreePort(app string) (Reservation, error) {
	payload, err := json.Marshal(map[string]string{"app": app})
	if err != nil {
		return Reservation{}, err
	}
	body, err := c.request("POST", "/v1/ports/next", string(payload))
	if err != nil {
		return Reservation{}, err
	}
	return ParseReservation(body)
}

func (c *Client) SetProductionPort(port, productionPort int) (AppPort, error) {
	if err := ValidatePort(port); err != nil {
		return AppPort{}, err
	}
	if err := ValidatePort(productionPort); err != nil {
		return AppPort{}, err
	}
	payload, err := json.Marshal(map[string]int{"productionPort": productionPort})
	if err != nil {
		return AppPort{}, err
	}
	body, err := c.request("PUT", "/v1/registry/"+strconv.Itoa(port)+"/production", string(payload))
	if err != nil {
		return AppPort{}, err
	}
	return ParseAppPort(body)
}

func (c *Client) ResolvePort(app string) (int, error) {
	body, err := c.request("GET", "/v1/apps/"+url.PathEscape(app)+"/port", "")
	if err != nil {
		return 0, err
	}
	found, err := ParseAppPort(body)
	if err != nil {
		return 0, err
	}
	if IsProduction(os.Getenv) {
		return found.ProductionPort, nil
	}
	return found.Port, nil
}

func (c *Client) entries(method, path string) ([]PortEntry, error) {
	body, err := c.request(method, path, "")
	if err != nil {
		return nil, err
	}
	return ParseEntries(body)
}

func (c *Client) request(method, path, payload string) (string, error) {
	var reader io.Reader
	if payload != "" {
		reader = strings.NewReader(payload)
	}
	req, err := http.NewRequest(method, c.BaseURL+path+"?format=tsv", reader)
	if err != nil {
		return "", err
	}
	req.Header.Set("X-Correlation-Id", c.CorrelationID)
	if payload != "" {
		req.Header.Set("Content-Type", "application/json")
	}
	resp, err := c.HTTP.Do(req)
	if err != nil {
		return "", err
	}
	defer resp.Body.Close()
	data, err := io.ReadAll(resp.Body)
	if err != nil {
		return "", err
	}
	if resp.StatusCode < 200 || resp.StatusCode > 299 {
		return "", &HTTPError{Status: resp.StatusCode, Body: string(data)}
	}
	return string(data), nil
}
