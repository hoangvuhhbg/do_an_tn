package com.example.videoservice;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class VideoserviceApplication {

	public static void main(String[] args) {
		SpringApplication.run(VideoserviceApplication.class, args);
	}

}
