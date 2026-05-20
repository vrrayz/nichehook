<?php

namespace App\Jobs;

use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

use App\Models\Lead;
use App\Models\WebhookConfig;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class PushLeadWebhookJob implements ShouldQueue
{
    use Queueable;

    protected $lead;
    protected $webhook;

    /**
     * Create a new job instance.
     */
    public function __construct(Lead $lead, WebhookConfig $webhook)
    {
        $this->lead = $lead;
        $this->webhook = $webhook;
    }

    /**
     * Execute the job.
     */
    public function handle(): void
    {
        Log::info("PushLeadWebhookJob: Dispatched webhook #{$this->webhook->id} ('{$this->webhook->name}') for Lead #{$this->lead->id}");

        $url = $this->webhook->url;
        $payload = [
            'event' => 'lead.enriched',
            'timestamp' => now()->toIso8601String(),
            'lead' => [
                'id' => $this->lead->id,
                'business_name' => $this->lead->business_name,
                'address' => $this->lead->address,
                'phone' => $this->lead->phone,
                'website' => $this->lead->website,
                'emails' => $this->lead->emails ?? [],
                'socials' => $this->lead->socials ?? [],
                'email_verification_status' => $this->lead->email_verification_status,
                'search' => [
                    'niche' => $this->lead->leadSearch->niche ?? 'unknown',
                    'city' => $this->lead->leadSearch->city ?? 'unknown',
                ],
                'scraped_at' => $this->lead->created_at->toIso8601String(),
            ]
        ];

        // Format custom headers from database json
        $headers = [];
        if (!empty($this->webhook->headers)) {
            foreach ($this->webhook->headers as $header) {
                $key = $header['key'] ?? null;
                $value = $header['value'] ?? null;
                if (!empty($key)) {
                    $headers[$key] = $value;
                }
            }
        }

        try {
            $response = Http::withHeaders($headers)
                ->timeout(15)
                ->post($url, $payload);

            if ($response->successful()) {
                Log::info("PushLeadWebhookJob Success: Lead #{$this->lead->id} pushed to Webhook #{$this->webhook->id}");
                $this->lead->update(['webhook_status' => 'sent']);
            } else {
                Log::error("PushLeadWebhookJob Failed: Webhook #{$this->webhook->id} returned Status Code " . $response->status());
                $this->lead->update(['webhook_status' => 'failed']);
            }

        } catch (\Exception $e) {
            Log::error("PushLeadWebhookJob Exception: " . $e->getMessage());
            $this->lead->update(['webhook_status' => 'failed']);
        }
    }
}
