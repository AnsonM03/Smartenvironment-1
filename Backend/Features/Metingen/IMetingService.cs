using System;

namespace Backend.Features.Metingen
{
    public interface IMetingService
    {
        Task ProcessMetingAsync(CreateMetingDto dto, CancellationToken cancellationToken = default);
    }
}
