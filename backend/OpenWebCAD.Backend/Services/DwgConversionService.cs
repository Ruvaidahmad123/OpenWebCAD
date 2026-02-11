using System;
using System.IO;
using System.Threading.Tasks;
using System.Diagnostics;
using Microsoft.Extensions.Logging;

namespace OpenWebCAD.Backend.Services
{
    public class DwgConversionService : IDwgConversionService
    {
        private readonly ILogger<DwgConversionService> _logger;

        public DwgConversionService(ILogger<DwgConversionService> logger)
        {
            _logger = logger;
        }

        public async Task<string> ConvertToSvgAsync(string inputPath, string outputDir)
        {
            // Ensure output directory exists
            if (!Directory.Exists(outputDir))
            {
                Directory.CreateDirectory(outputDir);
            }

            // ODA specific check
            string odaPath = @"C:\Program Files\ODA\ODAFileConverter 26.12.0\ODAFileConverter.exe";
            bool odaExists = File.Exists(odaPath);

            // If specific version not found, try to find any
            if (!odaExists)
            {
                var programFiles = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles);
                var odaDir = Path.Combine(programFiles, "ODA");
                if (Directory.Exists(odaDir))
                {
                    var subDirs = Directory.GetDirectories(odaDir, "ODAFileConverter*");
                    if (subDirs.Length > 0)
                    {
                        odaPath = Path.Combine(subDirs[0], "ODAFileConverter.exe");
                        odaExists = true;
                    }
                }
            }

            string extension = odaExists ? ".dxf" : ".svg";
            string outputFileName = Path.GetFileNameWithoutExtension(inputPath) + extension;
            string outputPath = Path.Combine(outputDir, outputFileName);
            
            try
            {
                if (odaExists)
                {
                    // ODA requires Input Folder -> Output Folder
                    // Create a unique temp folder for this conversion to avoid conflicts
                    string tempInputFolder = Path.Combine(Path.GetTempPath(), "OpenWebCAD_In_" + Guid.NewGuid());
                    Directory.CreateDirectory(tempInputFolder);
                    
                    try
                    {
                        // Copy input file to temp folder
                        string tempInputFile = Path.Combine(tempInputFolder, Path.GetFileName(inputPath));
                        File.Copy(inputPath, tempInputFile);
                        
                        _logger.LogInformation($"Starting ODA conversion: {odaPath}");
                        _logger.LogInformation($"Input: {tempInputFolder}, Output: {outputDir}");

                        var startInfo = new ProcessStartInfo
                        {
                            FileName = odaPath,
                            // Args: "Input Folder" "Output Folder" "Version" "Type" "Recurse" "Audit"
                            // Use ACAD2000 DXF which is ASCII and widely compatible
                            Arguments = $"\"{tempInputFolder}\" \"{outputDir}\" \"ACAD2000\" \"DXF\" \"0\" \"0\"",
                            RedirectStandardOutput = true,
                            RedirectStandardError = true,
                            UseShellExecute = false,
                            CreateNoWindow = true
                        };
                        
                        using var process = new Process { StartInfo = startInfo };
                        
                        var outputTask = new TaskCompletionSource<string>();
                        var errorTask = new TaskCompletionSource<string>();

                        process.OutputDataReceived += (s, e) => { if (e.Data != null) _logger.LogInformation($"ODA Out: {e.Data}"); };
                        process.ErrorDataReceived += (s, e) => { if (e.Data != null) _logger.LogError($"ODA Err: {e.Data}"); };

                        if (!process.Start())
                        {
                            throw new Exception("Failed to start ODA Converter process.");
                        }

                        process.BeginOutputReadLine();
                        process.BeginErrorReadLine();

                        using var cts = new CancellationTokenSource(TimeSpan.FromSeconds(30)); // 30s timeout
                        try 
                        {
                            await process.WaitForExitAsync(cts.Token);
                        }
                        catch (OperationCanceledException)
                        {
                            process.Kill();
                            throw new TimeoutException("ODA Conversion timed out after 30 seconds.");
                        }

                        _logger.LogInformation($"ODA Process exited with code: {process.ExitCode}");

                        if (process.ExitCode != 0)
                        {
                             throw new Exception($"ODA Converter failed with exit code {process.ExitCode}");
                        }

                        if (!File.Exists(outputPath))
                        {
                             // Sometimes ODA might output with a different case or name? 
                             // Or if it failed silently.
                             // Let's check if *any* file was created in outputDir matching the pattern
                             var possibleFiles = Directory.GetFiles(outputDir, Path.GetFileNameWithoutExtension(inputPath) + ".*");
                             if (possibleFiles.Length > 0)
                             {
                                 outputFileName = Path.GetFileName(possibleFiles[0]);
                                 _logger.LogInformation($"Found output file with different name/case: {outputFileName}");
                             }
                             else
                             {
                                 throw new FileNotFoundException($"Converted file not found at expected path: {outputPath}");
                             }
                        }
                    }
                    finally
                    {
                        if (Directory.Exists(tempInputFolder))
                        {
                            try { Directory.Delete(tempInputFolder, true); } catch { /* Ignore cleanup errors */ }
                        }
                    }
                }
                else 
                {
                     // Fallback to Mock if ODA not found
                     _logger.LogWarning("ODA File Converter not found. Using Mock conversion.");
                     await CreateMockSvg(outputPath, Path.GetFileName(inputPath));
                }
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error converting file");
                throw;
            }

            return outputFileName;
        }

        private async Task CreateMockSvg(string outputPath, string originalName)
        {
            // Simple SVG with a rectangle and text
            string svgContent = $@"<svg width='800' height='600' xmlns='http://www.w3.org/2000/svg'>
  <rect width='100%' height='100%' fill='#f0f0f0' />
  <rect x='50' y='50' width='100' height='100' stroke='black' fill='none' stroke-width='2' />
  <circle cx='300' cy='200' r='50' stroke='blue' fill='none' stroke-width='2' />
  <line x1='50' y1='300' x2='300' y2='300' stroke='red' stroke-width='2' />
  <text x='50' y='500' font-family='Arial' font-size='20' fill='black'>Mock Conversion of: {originalName}</text>
  <text x='50' y='530' font-family='Arial' font-size='14' fill='gray'>Install LibreDWG/ODA to get real conversion.</text>
</svg>";

            await File.WriteAllTextAsync(outputPath, svgContent);
        }
    }
}
