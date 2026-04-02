{
  "targets": [
    {
      "target_name": "camera",
      "sources": [ "camera.cc" ],
      "include_dirs": [
        "<!@(node -p \"require('node-addon-api').include\")",
        "../edsdk/include"
      ],
      "dependencies": [
        "<!(node -p \"require('node-addon-api').gyp\")"
      ],
      "defines": [ "NAPI_CPP_EXCEPTIONS" ],
      "libraries": [
        "<(module_root_dir)/../edsdk/lib/EDSDK.lib"
        ]
    }
  ]
}