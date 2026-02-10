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
            return File(bytes, "image/svg+xml", fileName);
        }
    }
}
