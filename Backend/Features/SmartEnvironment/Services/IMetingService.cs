using System;
using Backend.Features.SmartEnvironment.Dtos;

namespace Backend.Features.SmartEnvironment.Services
{
    public interface IMetingService
    {
        Task ProcessMetingAsync(CreateMetingDto dto, CancellationToken cancellationToken = default);
    }
}
