<?php

namespace App\Http\Controllers;

use App\Models\LeadSearch;
use App\Models\Lead;
use App\Models\WebhookConfig;
use App\Jobs\ScrapeLeadsJob;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class LeadSearchController extends Controller
{
    /**
     * Display the lead delivery dashboard.
     */
    public function index(): Response
    {
        // 1. Core aggregates
        $totalSearches = LeadSearch::count();
        $totalLeads = Lead::count();
        
        $verifiedCount = Lead::where('email_verification_status', 'valid')->count();
        $verifiedEmailRate = $totalLeads > 0 ? round(($verifiedCount / $totalLeads) * 100) : 0;
        
        $pushedToCrmCount = Lead::where('webhook_status', 'sent')->count();

        // 2. Fetch recent searches
        $searches = LeadSearch::withCount('leads')
            ->orderBy('created_at', 'desc')
            ->get();

        // 3. Fetch recent leads
        $leads = Lead::with('leadSearch')
            ->orderBy('created_at', 'desc')
            ->take(150)
            ->get();

        // 4. Fetch Webhook Integrations
        $webhooks = WebhookConfig::orderBy('created_at', 'desc')->get();

        // 5. 14-Day Collection Chart Data (PostgreSQL Grouping)
        $chartQuery = Lead::select(
            DB::raw("TO_CHAR(created_at, 'Mon DD') as date_label"),
            DB::raw("count(*) as leads_count"),
            DB::raw("date_trunc('day', created_at) as day_truncated")
        )
        ->groupBy('date_label', 'day_truncated')
        ->orderBy('day_truncated', 'asc')
        ->take(14)
        ->get();

        $chartData = $chartQuery->map(function ($item) {
            return [
                'date' => $item->date_label,
                'leads' => $item->leads_count,
            ];
        })->toArray();

        // Fallback chart data so UI is beautiful at very first launch
        if (empty($chartData)) {
            for ($i = 6; $i >= 0; $i--) {
                $chartData[] = [
                    'date' => now()->subDays($i)->format('M d'),
                    'leads' => 0,
                ];
            }
        }

        return Inertia::render('Dashboard', [
            'stats' => [
                'totalSearches' => $totalSearches,
                'totalLeads' => $totalLeads,
                'verifiedEmailRate' => $verifiedEmailRate,
                'pushedToCrmCount' => $pushedToCrmCount,
            ],
            'searches' => $searches,
            'leads' => $leads,
            'webhooks' => $webhooks,
            'chartData' => $chartData,
            'serperKeySet' => !empty(env('SERPER_API_KEY')),
        ]);
    }

    /**
     * Dispatch a background lead search job.
     */
    public function store(Request $request)
    {
        $validated = $request->validate([
            'niche' => 'required|string|max:100',
            'city' => 'required|string|max:100',
            'demo_mode' => 'nullable|boolean',
        ]);

        $search = LeadSearch::create([
            'niche' => $validated['niche'],
            'city' => $validated['city'],
            'status' => 'pending',
            'leads_found_count' => 0,
        ]);

        $forceDemo = $request->boolean('demo_mode', false);

        // Dispatch background job to scrape
        ScrapeLeadsJob::dispatch($search, $forceDemo);

        return redirect()->back()->with('flash', [
            'type' => 'success',
            'message' => "Search job for '{$validated['niche']}' in '{$validated['city']}' successfully queued in the background!"
        ]);
    }

    /**
     * View detailed search results.
     */
    public function show($id): Response
    {
        $search = LeadSearch::withCount('leads')->findOrFail($id);
        $leads = Lead::where('lead_search_id', $id)
            ->orderBy('created_at', 'desc')
            ->get();

        return Inertia::render('SearchDetail', [
            'search' => $search,
            'leads' => $leads,
        ]);
    }

    /**
     * Delete search history and cascade delete all its scraped leads.
     */
    public function destroy($id)
    {
        $search = LeadSearch::findOrFail($id);
        $search->delete();

        return redirect()->route('dashboard')->with('flash', [
            'type' => 'success',
            'message' => 'Search and its associated leads successfully deleted.'
        ]);
    }
}
