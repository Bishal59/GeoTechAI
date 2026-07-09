package services

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/url"
)

// LocationIQAddress holds the structured address components returned by LocationIQ
type LocationIQAddress struct {
	HouseNumber string `json:"house_number"`
	Road        string `json:"road"`
	City        string `json:"city"`
	Town        string `json:"town"`    // fallback when city is empty
	Village     string `json:"village"` // fallback when town is empty
	State       string `json:"state"`
	Country     string `json:"country"`
	CountryCode string `json:"country_code"`
	Postcode    string `json:"postcode"`
}

// City returns the best available city name across city/town/village fallbacks
func (a LocationIQAddress) BestCity() string {
	if a.City != "" {
		return a.City
	}
	if a.Town != "" {
		return a.Town
	}
	return a.Village
}

// LocationIQResult is the shape of a single result from LocationIQ
type LocationIQResult struct {
	PlaceID     string            `json:"place_id"`
	DisplayName string            `json:"display_name"`
	Lat         string            `json:"lat"`
	Lon         string            `json:"lon"`
	Type        string            `json:"type"`
	Importance  float64           `json:"importance"`
	Address     LocationIQAddress `json:"address"`
}

// LocationIQService defines the contract for interacting with the LocationIQ API
type LocationIQService interface {
	Autocomplete(query string) ([]LocationIQResult, error)
	Geocode(query string) (*LocationIQResult, error)
	ReverseGeocode(lat, lng float64) (*LocationIQResult, error)
}

type locationIQService struct {
	apiKey     string
	httpClient *http.Client
	baseURL    string
}

// NewLocationIQService creates a new LocationIQ service instance
func NewLocationIQService(apiKey string) LocationIQService {
	return &locationIQService{
		apiKey:     apiKey,
		httpClient: &http.Client{},
		baseURL:    "https://us1.locationiq.com/v1",
	}
}

// Autocomplete returns address suggestions for a partial query string.
// Call this as the user types in the address field (debounce on frontend).
func (s *locationIQService) Autocomplete(query string) ([]LocationIQResult, error) {
	endpoint := fmt.Sprintf(
		"%s/autocomplete?key=%s&q=%s&limit=5&dedupe=1&format=json&addressdetails=1",
		s.baseURL,
		s.apiKey,
		url.QueryEscape(query),
	)

	resp, err := s.httpClient.Get(endpoint)
	if err != nil {
		return nil, fmt.Errorf("locationiq autocomplete request failed: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode == http.StatusTooManyRequests {
		return nil, fmt.Errorf("location search rate limit reached, please try again shortly")
	}
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("locationiq autocomplete returned status %d", resp.StatusCode)
	}

	var results []LocationIQResult
	if err := json.NewDecoder(resp.Body).Decode(&results); err != nil {
		return nil, fmt.Errorf("decoding autocomplete response: %w", err)
	}

	return results, nil
}

// Geocode converts a full address string into coordinates and structured address data.
// Call this when you need to resolve an address that wasn't picked from autocomplete.
func (s *locationIQService) Geocode(query string) (*LocationIQResult, error) {
	endpoint := fmt.Sprintf(
		"%s/search?key=%s&q=%s&limit=1&format=json&addressdetails=1",
		s.baseURL,
		s.apiKey,
		url.QueryEscape(query),
	)

	resp, err := s.httpClient.Get(endpoint)
	if err != nil {
		return nil, fmt.Errorf("locationiq geocode request failed: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode == http.StatusTooManyRequests {
		return nil, fmt.Errorf("location search rate limit reached, please try again shortly")
	}
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("locationiq geocode returned status %d", resp.StatusCode)
	}

	var results []LocationIQResult
	if err := json.NewDecoder(resp.Body).Decode(&results); err != nil {
		return nil, fmt.Errorf("decoding geocode response: %w", err)
	}
	if len(results) == 0 {
		return nil, fmt.Errorf("no location found for: %s", query)
	}

	return &results[0], nil
}

// ReverseGeocode converts lat/lng coordinates back into a human-readable address.
func (s *locationIQService) ReverseGeocode(lat, lng float64) (*LocationIQResult, error) {
	endpoint := fmt.Sprintf(
		"%s/reverse?key=%s&lat=%f&lon=%f&format=json&addressdetails=1",
		s.baseURL,
		s.apiKey,
		lat,
		lng,
	)

	resp, err := s.httpClient.Get(endpoint)
	if err != nil {
		return nil, fmt.Errorf("locationiq reverse geocode request failed: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode == http.StatusTooManyRequests {
		return nil, fmt.Errorf("location search rate limit reached, please try again shortly")
	}
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("locationiq reverse geocode returned status %d", resp.StatusCode)
	}

	var result LocationIQResult
	if err := json.NewDecoder(resp.Body).Decode(&result); err != nil {
		return nil, fmt.Errorf("decoding reverse geocode response: %w", err)
	}

	return &result, nil
}
