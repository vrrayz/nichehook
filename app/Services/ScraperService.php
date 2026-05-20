<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

class ScraperService
{
    /**
     * Scrape leads for a given niche and city.
     *
     * @param string $niche
     * @param string $city
     * @param bool $forceDemo
     * @return array
     */
    public function scrape(string $niche, string $city, bool $forceDemo = false): array
    {
        $apiKey = env('SERPER_API_KEY');

        // Fallback to demo mode if no API key is set or if demo is explicitly requested
        if ($forceDemo || empty($apiKey)) {
            Log::info("Using Demo Scraper for '{$niche}' in '{$city}' (Reason: " . (empty($apiKey) ? "Missing API Key" : "User requested demo") . ")");
            return $this->scrapeDemo($niche, $city);
        }

        Log::info("Using Serper.dev Scraper for '{$niche}' in '{$city}'");
        return $this->scrapeSerper($niche, $city, $apiKey);
    }

    /**
     * Scrape real businesses using Serper.dev Google Places API.
     */
    protected function scrapeSerper(string $niche, string $city, string $apiKey): array
    {
        $query = "{$niche} in {$city}";

        try {
            $response = Http::withHeaders([
                'X-API-KEY' => $apiKey,
                'Content-Type' => 'application/json',
            ])->timeout(30)->post('https://google.serper.dev/places', [
                'q' => $query,
            ]);

            if ($response->failed()) {
                Log::error("Serper API request failed: " . $response->body());
                return $this->scrapeDemo($niche, $city); // Soft fallback to demo so user gets results
            }

            $data = $response->json();
            $places = $data['places'] ?? [];

            $results = [];
            foreach ($places as $place) {
                $results[] = [
                    'business_name' => $place['title'] ?? 'Unknown Business',
                    'address' => $place['address'] ?? null,
                    'phone' => $place['phoneNumber'] ?? null,
                    'website' => $place['website'] ?? null,
                    'is_demo' => false,
                ];
            }

            return $results;

        } catch (\Exception $e) {
            Log::error("Exception in Serper Scraper: " . $e->getMessage());
            return $this->scrapeDemo($niche, $city); // Soft fallback
        }
    }

    /**
     * High-fidelity simulated scraper to generate realistic local leads instantly.
     */
    protected function scrapeDemo(string $niche, string $city): array
    {
        // Add artificial delay to simulate real network request
        usleep(800000); 

        $nicheClean = Str::title(trim($niche));
        $cityClean = Str::title(trim($city));
        
        // Dynamic generation prefixes and suffixes
        $prefixes = ['Elite', 'Summit', 'Apex', 'Premier', 'Vanguard', 'Precision', 'Blue Ribbon', 'Pro', 'Choice', 'NextGen'];
        $suffixes = ['Hub', 'Group', 'Solutions', 'Co', 'Services', 'Partners', 'Experts', 'Associates', 'Works', 'Pros'];
        
        $businesses = [];
        $domainExtensions = ['.com', '.co', '.net', '.org', '.io'];
        
        // Generate 6 to 12 realistic businesses
        $count = rand(8, 12);
        for ($i = 0; $i < $count; $i++) {
            $pref = $prefixes[array_rand($prefixes)];
            $suff = $suffixes[array_rand($suffixes)];
            
            // Compose name: e.g. "Apex Plumbers Group" or "Austin Elite Plumbers"
            if (rand(0, 1)) {
                $name = "{$pref} {$nicheClean} {$suff}";
            } else {
                $name = "{$cityClean} {$pref} {$nicheClean}";
            }

            // Remove special characters for domain name
            $domainSeed = Str::slug($name);
            $ext = $domainExtensions[array_rand($domainExtensions)];
            $website = "https://www.{$domainSeed}{$ext}";

            // Generate realistic local phone
            $areaCode = $this->getAreaCodeForCity($cityClean);
            $phone = "({$areaCode}) " . rand(100, 999) . "-" . rand(1000, 9999);

            // Generate realistic address
            $streetNum = rand(100, 9999);
            $streets = ['Main St', 'Broadway', 'Oak Ave', 'Pine St', 'Maple Dr', 'Cedar Rd', 'Washington Blvd', '2nd Ave', 'Commerce St', 'Congress Ave'];
            $street = $streets[array_rand($streets)];
            $zip = rand(10000, 99999);
            $address = "{$streetNum} {$street}, {$cityClean}, " . $this->getStateFromCity($cityClean) . " {$zip}";

            $businesses[] = [
                'business_name' => $name,
                'address' => $address,
                'phone' => $phone,
                'website' => $website,
                'is_demo' => true,
            ];
        }

        return $businesses;
    }

    /**
     * Map common cities to phone area codes for realistic data.
     */
    protected function getAreaCodeForCity(string $city): string
    {
        $cityLower = strtolower($city);
        if (str_contains($cityLower, 'austin')) return '512';
        if (str_contains($cityLower, 'miami')) return '305';
        if (str_contains($cityLower, 'new york') || str_contains($cityLower, 'nyc')) return '212';
        if (str_contains($cityLower, 'los angeles') || str_contains($cityLower, 'la')) return '310';
        if (str_contains($cityLower, 'chicago')) return '312';
        if (str_contains($cityLower, 'dallas')) return '214';
        if (str_contains($cityLower, 'houston')) return '713';
        if (str_contains($cityLower, 'san francisco')) return '415';
        if (str_contains($cityLower, 'seattle')) return '206';
        if (str_contains($cityLower, 'denver')) return '303';
        
        return (string)rand(200, 999); // Random area code
    }

    /**
     * Guess state abbreviation from city search to make address look extremely premium.
     */
    protected function getStateFromCity(string $city): string
    {
        $parts = explode(',', $city);
        if (count($parts) > 1) {
            return strtoupper(trim($parts[1]));
        }
        
        $cityLower = strtolower($city);
        if (str_contains($cityLower, 'austin') || str_contains($cityLower, 'dallas') || str_contains($cityLower, 'houston')) return 'TX';
        if (str_contains($cityLower, 'miami') || str_contains($cityLower, 'orlando')) return 'FL';
        if (str_contains($cityLower, 'new york')) return 'NY';
        if (str_contains($cityLower, 'los angeles') || str_contains($cityLower, 'san francisco')) return 'CA';
        if (str_contains($cityLower, 'chicago')) return 'IL';
        if (str_contains($cityLower, 'seattle')) return 'WA';
        if (str_contains($cityLower, 'denver')) return 'CO';
        
        return 'US';
    }
}
