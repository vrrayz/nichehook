<?php

namespace App\Http\Controllers;

use App\Models\Lead;
use App\Models\WebhookConfig;
use App\Jobs\PushLeadWebhookJob;
use Illuminate\Http\Request;

class LeadController extends Controller
{
    /**
     * Manually dispatch jobs to push a single lead to all active webhooks.
     */
    public function pushToWebhook($id)
    {
        $lead = Lead::findOrFail($id);
        $activeWebhooks = WebhookConfig::where('is_active', true)->get();

        if ($activeWebhooks->isEmpty()) {
            return redirect()->back()->with('flash', [
                'type' => 'error',
                'message' => 'No active webhooks configured! Please add and activate an integration first.'
            ]);
        }

        foreach ($activeWebhooks as $webhook) {
            PushLeadWebhookJob::dispatch($lead, $webhook);
        }

        // Instantly mark status as pending so UI updates
        $lead->update(['webhook_status' => 'pending']);

        return redirect()->back()->with('flash', [
            'type' => 'success',
            'message' => "Manual push job dispatched successfully for '{$lead->business_name}'!"
        ]);
    }
}
