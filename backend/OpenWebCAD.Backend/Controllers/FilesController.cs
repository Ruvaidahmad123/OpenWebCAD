using Microsoft.AspNetCore.Mvc;
using OpenWebCAD.Backend.Services;

namespace OpenWebCAD.Backend.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class FilesController : ControllerBase
    {
        private readonly IDwgConversionService _conversionService;
        private readonly IWebHostEnvironment _env;

        public FilesController(IDwgConversionService conversionService, IWebHostEnvironment env)
        {
            _conversionService = conversionService;
            _env = env;
        }

        [HttpPost("upload")]
        public async Task<IActionResult> Upload(IFormFile file)
        {
            if (file == null || file.Length == 0)
                return BadRequest("No file uploaded.");

            var uploadsPath = Path.Combine(_env.ContentRootPath, "Uploads");
            if (!Directory.Exists(uploadsPath))
                Directory.CreateDirectory(uploadsPath);

            var filePath = Path.Combine(uploadsPath, file.FileName);

            using (var stream = new FileStream(filePath, FileMode.Create))
            {
                await file.CopyToAsync(stream);
            }

            var convertedPath = Path.Combine(_env.ContentRootPath, "Converted");
            var svgFileName = await _conversionService.ConvertToSvgAsync(filePath, convertedPath);

            return Ok(new { fileName = svgFileName, url = $"/api/files/download/{svgFileName}" });
        }

        [HttpGet("download/{fileName}")]
        public IActionResult Download(string fileName)
        {
            var path = Path.Combine(_env.ContentRootPath, "Converted", fileName);
            if (!System.IO.File.Exists(path))
                return NotFound();

            var bytes = System.IO.File.ReadAllBytes(path);
            var ext = Path.GetExtension(fileName).ToLowerInvariant();
            var contentType = ext switch
            {
                ".svg" => "image/svg+xml",
                ".dxf" => "text/plain",
                _ => "application/octet-stream"
            };
            return File(bytes, contentType, fileName);
        }

        [HttpPost("export-dwg")]
        public async Task<IActionResult> ExportDwg(IFormFile file)
        {
            if (file == null || file.Length == 0)
                return BadRequest("No file uploaded.");

            var tempDir = Path.Combine(Path.GetTempPath(), "OpenWebCAD_Export_" + Guid.NewGuid());
            Directory.CreateDirectory(tempDir);

            try
            {
                var svgPath = Path.Combine(tempDir, "drawing.svg");
                using (var stream = new FileStream(svgPath, FileMode.Create))
                {
                    await file.CopyToAsync(stream);
                }

                // Generate a DXF from SVG, then convert DXF -> DWG via ODA
                var svgContent = await System.IO.File.ReadAllTextAsync(svgPath);
                var dxfContent = GenerateMinimalDxf(svgContent);
                var dxfPath = Path.Combine(tempDir, "drawing.dxf");
                await System.IO.File.WriteAllTextAsync(dxfPath, dxfContent);

                // Try ODA File Converter
                string odaPath = @"C:\Program Files\ODA\ODAFileConverter 26.12.0\ODAFileConverter.exe";
                if (!System.IO.File.Exists(odaPath))
                {
                    var programFiles = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles);
                    var odaDir = Path.Combine(programFiles, "ODA");
                    if (Directory.Exists(odaDir))
                    {
                        var subDirs = Directory.GetDirectories(odaDir, "ODAFileConverter*");
                        if (subDirs.Length > 0)
                            odaPath = Path.Combine(subDirs[0], "ODAFileConverter.exe");
                    }
                }

                if (System.IO.File.Exists(odaPath))
                {
                    var outDir = Path.Combine(tempDir, "out");
                    Directory.CreateDirectory(outDir);
                    var dxfDir = Path.Combine(tempDir, "dxfin");
                    Directory.CreateDirectory(dxfDir);
                    System.IO.File.Copy(dxfPath, Path.Combine(dxfDir, "drawing.dxf"));

                    var psi = new System.Diagnostics.ProcessStartInfo
                    {
                        FileName = odaPath,
                        Arguments = $"\"{dxfDir}\" \"{outDir}\" \"ACAD2018\" \"DWG\" \"0\" \"0\"",
                        RedirectStandardOutput = true,
                        RedirectStandardError = true,
                        UseShellExecute = false,
                        CreateNoWindow = true
                    };

                    using var proc = System.Diagnostics.Process.Start(psi);
                    if (proc != null)
                    {
                        await proc.WaitForExitAsync();
                        var dwgFiles = Directory.GetFiles(outDir, "*.dwg");
                        if (dwgFiles.Length > 0)
                        {
                            var dwgBytes = await System.IO.File.ReadAllBytesAsync(dwgFiles[0]);
                            return File(dwgBytes, "application/octet-stream", "drawing.dwg");
                        }
                    }
                }

                // Fallback: return the DXF if ODA not available
                var dxfBytes = await System.IO.File.ReadAllBytesAsync(dxfPath);
                return File(dxfBytes, "application/dxf", "drawing.dxf");
            }
            finally
            {
                try { Directory.Delete(tempDir, true); } catch { }
            }
        }

        private string GenerateMinimalDxf(string svgContent)
        {
            var sb = new System.Text.StringBuilder();
            sb.AppendLine("0\nSECTION\n2\nHEADER\n0\nENDSEC");
            sb.AppendLine("0\nSECTION\n2\nENTITIES");

            // Lines
            var lineRegex = new System.Text.RegularExpressions.Regex(
                @"<line\s[^>]*x1=""([^""]+)""[^>]*y1=""([^""]+)""[^>]*x2=""([^""]+)""[^>]*y2=""([^""]+)""",
                System.Text.RegularExpressions.RegexOptions.IgnoreCase);
            foreach (System.Text.RegularExpressions.Match m in lineRegex.Matches(svgContent))
            {
                if (double.TryParse(m.Groups[1].Value, out var x1) &&
                    double.TryParse(m.Groups[2].Value, out var y1) &&
                    double.TryParse(m.Groups[3].Value, out var x2) &&
                    double.TryParse(m.Groups[4].Value, out var y2))
                {
                    sb.AppendLine($"0\nLINE\n8\n0\n10\n{x1}\n20\n{-y1}\n30\n0\n11\n{x2}\n21\n{-y2}\n31\n0");
                }
            }

            // Circles
            var circleRegex = new System.Text.RegularExpressions.Regex(
                @"<circle\s[^>]*cx=""([^""]+)""[^>]*cy=""([^""]+)""[^>]*r=""([^""]+)""",
                System.Text.RegularExpressions.RegexOptions.IgnoreCase);
            foreach (System.Text.RegularExpressions.Match m in circleRegex.Matches(svgContent))
            {
                if (double.TryParse(m.Groups[1].Value, out var cx) &&
                    double.TryParse(m.Groups[2].Value, out var cy) &&
                    double.TryParse(m.Groups[3].Value, out var r))
                {
                    sb.AppendLine($"0\nCIRCLE\n8\n0\n10\n{cx}\n20\n{-cy}\n30\n0\n40\n{r}");
                }
            }

            // Rects as 4 lines
            var rectRegex = new System.Text.RegularExpressions.Regex(
                @"<rect\s[^>]*x=""([^""]+)""[^>]*y=""([^""]+)""[^>]*width=""([^""]+)""[^>]*height=""([^""]+)""",
                System.Text.RegularExpressions.RegexOptions.IgnoreCase);
            foreach (System.Text.RegularExpressions.Match m in rectRegex.Matches(svgContent))
            {
                if (double.TryParse(m.Groups[1].Value, out var x) &&
                    double.TryParse(m.Groups[2].Value, out var y) &&
                    double.TryParse(m.Groups[3].Value, out var w) &&
                    double.TryParse(m.Groups[4].Value, out var h))
                {
                    sb.AppendLine($"0\nLINE\n8\n0\n10\n{x}\n20\n{-y}\n30\n0\n11\n{x + w}\n21\n{-y}\n31\n0");
                    sb.AppendLine($"0\nLINE\n8\n0\n10\n{x + w}\n20\n{-y}\n30\n0\n11\n{x + w}\n21\n{-(y + h)}\n31\n0");
                    sb.AppendLine($"0\nLINE\n8\n0\n10\n{x + w}\n20\n{-(y + h)}\n30\n0\n11\n{x}\n21\n{-(y + h)}\n31\n0");
                    sb.AppendLine($"0\nLINE\n8\n0\n10\n{x}\n20\n{-(y + h)}\n30\n0\n11\n{x}\n21\n{-y}\n31\n0");
                }
            }

            sb.AppendLine("0\nENDSEC\n0\nEOF");
            return sb.ToString();
        }
    }
}
