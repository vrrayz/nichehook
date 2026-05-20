<?php

namespace App\Http\Controllers;

use App\Models\WebhookConfig;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class WebhookController extends Controller
{
    /**
     * Store or update a webhook integration.
     */
    public function store(Request $request)
    {
        $validated = $request->validate([
            'id' => 'nullable|exists:webhook_configs,id',
            'name' => 'required|string|max:100',
            'url' => 'required|url|max:255',
            'headers' => 'nullable|array',
            'headers.*.key' => 'required_with:headers.*.value|string|max:100',
            'headers.*.value' => 'required_with:headers.*.key|string|max:255',
            'is_active' => 'nullable|boolean',
        ]);

        // Clean headers structure to strip out empty rows
        $headers = collect($request->input('headers', []))
            ->filter(fn($item) => !empty($item['key']))
            ->values()
            ->toArray();

        $webhook = WebhookConfig::updateOrCreate(
            ['id' => $validated['id'] ?? null],
            [
                'name' => $validated['name'],
                'url' => $validated['url'],
                'headers' => $headers,
                'is_active' => $request->boolean('is_active', true),
            ]
        );

        $action = isset($validated['id']) ? 'updated' : 'created';

        return redirect()->back()->with('flash', [
            'type' => 'success',
            'message' => "Webhook integration '{$webhook->name}' successfully {$action}!"
        ]);
    }

    /**
     * Delete a webhook integration.
     */
    public function destroy($id)
    {
        $webhook = WebhookConfig::findOrFail($id);
        $webhook->delete();

        return redirect()->back()->with('flash', [
            'type' => 'success',
            'message' => 'Webhook integration deleted successfully.'
        ]);
    }

    /**
     * Run a live webhook test by issuing an immediate HTTP request.
     */
    public function test(Request $request, $id)
    {
        $webhook = WebhookConfig::findOrFail($id);
        
        Log::info("WebhookController: Executing live test for WebhookConfig #{$webhook->id}");

        // Build premium mock data payload
        $payload = [
            'event' => 'lead.test_connection',
            'timestamp' => now()->toIso8601String(),
            'message' => 'Hello! This is a test request from LocalLeadDelivery.',
            'lead' => [
                'id' => 9999,
                'business_name' => 'ATX Plumbing Pros (Test Lead)',
                'address' => '500 E 6th St, Austin, TX 78701',
                'phone' => '(512) 555-9019',
                'website' => 'https://atxplumbingpros.local',
                'emails' => ['contact@atxplumbingpros.local', 'hello@atxplumbingpros.local'],
                'socials' => [
                    'facebook' => 'https://facebook.com/atxplumbingpros',
                    'linkedin' => 'https://linkedin.com/company/atxplumbingpros',
                ],
                'email_verification_status' => 'valid',
                'search' => [
                    'niche' => 'Plumber',
                    'city' => 'Austin, TX',
                ],
                'scraped_at' => now()->toIso8601String(),
            ]
        ];

        $headers = [];
        if (!empty($webhook->headers)) {
            foreach ($webhook->headers as $header) {
                $key = $header['key'] ?? null;
                $value = $header['value'] ?? null;
                if (!empty($key)) {
                    $headers[$key] = $value;
                }
            }
        }

        try {
            $startTime = microtime(true);
            $response = Http::withHeaders($headers)
                ->timeout(10)
                ->post($webhook->url, $payload);
            $responseTime = round((microtime(true) - $startTime) * 1000);

            $statusCode = $response->status();
            $bodyPreview = substr($response->body(), 0, 300);

            if ($response->successful()) {
                return response()->json([
                    'success' => true,
                    'status_code' => $statusCode,
                    'response_time' => $responseTime,
                    'message' => 'Connection successful!',
                    'body' => $bodyPreview
                ]);
            } else {
                return response()->json([
                    'success' => false,
                    'status_code' => $statusCode,
                    'response_time' => $responseTime,
                    'message' => "Returned error code {$statusCode}",
                    'body' => $bodyPreview
                ]);
            }

        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'status_code' => 500,
                'response_time' => 0,
                'message' => 'Failed to reach URL',
                'body' => $e->getMessage()
            ]);
        }
    }
}
