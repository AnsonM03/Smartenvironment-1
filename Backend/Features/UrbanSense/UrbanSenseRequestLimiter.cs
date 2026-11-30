using System.Threading.RateLimiting;

namespace Backend.Features.UrbanSense;

public sealed class UrbanSenseRequestLimiter : IDisposable
{
    private readonly SlidingWindowRateLimiter _limiter;

    public UrbanSenseRequestLimiter(int permitLimit)
    {
        if (permitLimit is < 1 or >= 60)
        {
            throw new ArgumentOutOfRangeException(
                nameof(permitLimit),
                "The per-process request limit must be between 1 and 59 per minute.");
        }

        _limiter = new SlidingWindowRateLimiter(new SlidingWindowRateLimiterOptions
        {
            AutoReplenishment = true,
            PermitLimit = permitLimit,
            QueueLimit = 0,
            QueueProcessingOrder = QueueProcessingOrder.OldestFirst,
            SegmentsPerWindow = 6,
            Window = TimeSpan.FromMinutes(1)
        });
    }

    public ValueTask<RateLimitLease> AcquireAsync(CancellationToken cancellationToken) =>
        _limiter.AcquireAsync(1, cancellationToken);

    public void Dispose() => _limiter.Dispose();
}
