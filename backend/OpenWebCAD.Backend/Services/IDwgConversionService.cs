namespace OpenWebCAD.Backend.Services
{
    public interface IDwgConversionService
    {
        Task<string> ConvertToSvgAsync(string inputPath, string outputDir);
    }
}
