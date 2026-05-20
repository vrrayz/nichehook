<?php

namespace App\Jobs;

use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

use App\Models\LeadSearch;
use App\Models\Lead;
use App\Services\ScraperService;
use App\Jobs\EnrichLeadJob;
use Illuminate\Support\Facades\Log;

class ScrapeLeadsJob implements ShouldQueue
{
    use Queueable;

    protected $leadSearch;
    protected $forceDemo;

    /**
     * Create a new job instance.
     */
    public function __construct(LeadSearch $leadSearch, bool $forceDemo = false)
    {
        $this->leadSearch = $leadSearch;
        $this->forceDemo = $forceDemo;
    }

    /**
     * Execute the job.
     */
    public function handle(ScraperService $scraperService): void
    {
        $this->leadSearch->update(['status' => 'scraping']);

        try {
            $leadsData = $scraperService->scrape(
                $this->leadSearch->niche,
                $this->leadSearch->city,
                $this->forceDemo
            );

            $leadsCount = count($leadsData);
            Log::info("ScrapeLeadsJob: Found {$leadsCount} leads for Search #{$this->leadSearch->id}");

            foreach ($leadsData as $data) {
                $lead = Lead::create([
                    'lead_search_id' => $this->leadSearch->id,
                    'business_name' => $data['business_name'],
                    'address' => $data['address'],
                    'phone' => $data['phone'],
                    'website' => $data['website'],
                    'emails' => [],
                    'socials' => [],
                    'email_verification_status' => 'unverified',
                    'webhook_status' => 'pending',
                ]);

                // Dispatch enrichment job for each lead to scrape their home page
                // Note: If in demo mode, EnrichLeadJob will simulate enrichment instantly
                EnrichLeadJob::dispatch($lead, $this->forceDemo || empty(env('SERPER_API_KEY')));
            }

            $this->leadSearch->update([
                'status' => 'completed',
                'leads_found_count' => $leadsCount,
            ]);

        } catch (\Exception $e) {
            Log::error("ScrapeLeadsJob Exception: " . $e->getMessage());
            $this->leadSearch->update(['status' => 'failed']);
        }
    }
}
